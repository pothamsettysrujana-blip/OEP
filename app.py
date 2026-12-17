import os
import re
import time
from functools import wraps

import mysql.connector
from flask import Flask, jsonify, request, session, send_file
from flask_bcrypt import Bcrypt
from flask_cors import CORS
from flask_session import Session
from dotenv import load_dotenv
from datetime import date, datetime
from decimal import Decimal
import razorpay 
from io import BytesIO
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import (HRFlowable, Paragraph, SimpleDocTemplate,
                                Spacer, Table, TableStyle)

from cmail import send_mail
from otp import genotp

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("SECRET_KEY")
app.config["SESSION_TYPE"] = "filesystem"
app.config["SESSION_PERMANENT"] = False
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
if os.getenv("PRODUCTION", "false").lower() == "true":
    app.config["SESSION_COOKIE_SAMESITE"] = "None"
    app.config["SESSION_COOKIE_SECURE"] = True
Session(app)
bcrypt = Bcrypt(app)
ALLOWED = [o.strip() for o in os.getenv(
    "FRONTEND_ORIGINS", "http://localhost:5173,http://localhost:5174").split(",") if o.strip()]
CORS(app, supports_credentials=True, origins=ALLOWED)

EMAIL_RE = re.compile(r"^[\w.+-]+@[\w-]+\.[\w.-]+$")
OTP_TTL = 300  # 5 minutes
TABLES = {"user": "users", "admin": "admins"}


def get_db():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        database=os.getenv("DB_NAME"),
    )


def fail(message, code=400):
    return jsonify({"success": False, "error": message}), code


def login_required(role=None):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            if "id" not in session:
                return fail("Please login first", 401)
            if role and session.get("role") != role:
                return fail("Access denied", 403)
            return fn(*args, **kwargs)
        return wrapper
    return decorator


# ---------- shared auth logic ----------
def start_register(role):
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    phone = (data.get("phone") or "").strip()
    password = data.get("password") or ""

    if not name:
        return fail("Name is required")
    if not EMAIL_RE.match(email):
        return fail("Enter a valid email")
    if len(password) < 6:
        return fail("Password must be at least 6 characters")
    if role == "user" and phone and not re.fullmatch(r"\d{10}", phone):
        return fail("Phone must be 10 digits")
    if role == "admin" and data.get("admin_key") != os.getenv("ADMIN_KEY"):
        return fail("Invalid admin key", 403)

    db = get_db()
    cur = db.cursor()
    cur.execute(f"SELECT 1 FROM {TABLES[role]} WHERE email=%s", (email,))
    exists = cur.fetchone()
    cur.close()
    db.close()
    if exists:
        return fail("Email already registered", 409)

    otp = genotp()
    sent = send_mail(email, "Online Event Planner - Email OTP",
                     f"Your OTP is {otp}. It is valid for 5 minutes.")
    if not sent:
        return fail("Could not send OTP email", 500)

    session["pending_" + role] = {
        "name": name, "email": email, "phone": phone,
        "password": bcrypt.generate_password_hash(password).decode("utf-8"),
        "otp": otp, "expires": time.time() + OTP_TTL,
    }
    return jsonify({"success": True, "message": "OTP sent to your email"})


def finish_register(role):
    data = request.get_json(silent=True) or {}
    pending = session.get("pending_" + role)
    if not pending:
        return fail("Please register first")
    if time.time() > pending["expires"]:
        session.pop("pending_" + role, None)
        return fail("OTP expired, register again")
    if (data.get("otp") or "").strip() != pending["otp"]:
        return fail("Wrong OTP")

    db = get_db()
    cur = db.cursor()
    try:
        if role == "user":
            cur.execute(
                "INSERT INTO users (name,email,phone,password) VALUES (%s,%s,%s,%s)",
                (pending["name"], pending["email"], pending["phone"], pending["password"]))
        else:
            cur.execute(
                "INSERT INTO admins (name,email,password) VALUES (%s,%s,%s)",
                (pending["name"], pending["email"], pending["password"]))
        db.commit()
        new_id = cur.lastrowid
    except mysql.connector.IntegrityError:
        return fail("Email already registered", 409)
    finally:
        cur.close()
        db.close()

    session.clear()
    session["id"] = new_id
    session["name"] = pending["name"]
    session["role"] = role
    return jsonify({"success": True, "message": "Registration successful",
                    "name": pending["name"], "role": role}), 201


def do_login(role):
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    id_col = "user_id" if role == "user" else "admin_id"

    db = get_db()
    cur = db.cursor()
    cur.execute(f"SELECT {id_col}, name, password FROM {TABLES[role]} WHERE email=%s", (email,))
    row = cur.fetchone()
    cur.close()
    db.close()

    if not row or not bcrypt.check_password_hash(row[2], password):
        return fail("Invalid email or password", 401)

    session.clear()
    session["id"] = row[0]
    session["name"] = row[1]
    session["role"] = role
    return jsonify({"success": True, "role": role, "name": row[1]})


# ---------- routes ----------
@app.route("/", methods=["GET"])
def home():
    return jsonify({"message": "Online Event Planner backend running"})


@app.route("/user/register", methods=["POST"])
def user_register():
    return start_register("user")


@app.route("/user/verify-otp", methods=["POST"])
def user_verify():
    return finish_register("user")


@app.route("/user/login", methods=["POST"])
def user_login():
    return do_login("user")


@app.route("/admin/register", methods=["POST"])
def admin_register():
    return start_register("admin")


@app.route("/admin/verify-otp", methods=["POST"])
def admin_verify():
    return finish_register("admin")


@app.route("/admin/login", methods=["POST"])
def admin_login():
    return do_login("admin")


@app.route("/me", methods=["GET"])
@login_required()
def me():
    return jsonify({"success": True, "id": session["id"],
                    "name": session["name"], "role": session["role"]})


@app.route("/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"success": True, "message": "Logged out"})

# ================= PHASE 4: CATEGORIES & PACKAGES =================
def query(sql, params=(), one=False):
    db = get_db()
    cur = db.cursor(dictionary=True)
    cur.execute(sql, params)
    rows = cur.fetchall()
    cur.close()
    db.close()
    for r in rows:
        for k, v in r.items():
            if isinstance(v, Decimal):
                r[k] = float(v)
            elif isinstance(v, (date, datetime)):
                r[k] = v.isoformat()
    return (rows[0] if rows else None) if one else rows


def execute(sql, params=()):
    db = get_db()
    cur = db.cursor()
    try:
        cur.execute(sql, params)
        db.commit()
        return cur.lastrowid, cur.rowcount
    finally:
        cur.close()
        db.close()


# ---------- public ----------
@app.route("/categories", methods=["GET"])
def list_categories():
    rows = query("""
        SELECT c.category_id, c.name, c.description, c.image,
               MIN(p.price) AS starting_price
        FROM categories c
        LEFT JOIN packages p ON p.category_id = c.category_id
        GROUP BY c.category_id ORDER BY c.name
    """)
    for r in rows:
        r["starting_price"] = float(r["starting_price"]) if r["starting_price"] else None
    return jsonify({"success": True, "categories": rows})


@app.route("/categories/<int:cid>", methods=["GET"])
def get_category(cid):
    cat = query("SELECT * FROM categories WHERE category_id=%s", (cid,), one=True)
    if not cat:
        return fail("Category not found", 404)
    pkgs = query("""SELECT * FROM packages WHERE category_id=%s
                    ORDER BY FIELD(name,'Basic','Standard','Premium')""", (cid,))
    for p in pkgs:
        p["features_list"] = [f.strip() for f in (p["features"] or "").split(",") if f.strip()]
    return jsonify({"success": True, "category": cat, "packages": pkgs})


@app.route("/packages/<int:pid>", methods=["GET"])
def get_package(pid):
    pkg = query("""SELECT p.*, c.name AS category_name FROM packages p
                   JOIN categories c ON c.category_id = p.category_id
                   WHERE p.package_id=%s""", (pid,), one=True)
    if not pkg:
        return fail("Package not found", 404)
    return jsonify({"success": True, "package": pkg})


# ---------- admin: categories ----------
@app.route("/admin/categories", methods=["POST"])
@login_required("admin")
def add_category():
    d = request.get_json(silent=True) or {}
    name = (d.get("name") or "").strip()
    if not name:
        return fail("Category name is required")
    try:
        new_id, _ = execute(
            "INSERT INTO categories (name, description, image) VALUES (%s,%s,%s)",
            (name, d.get("description"), d.get("image")))
    except mysql.connector.IntegrityError:
        return fail("Category already exists", 409)
    return jsonify({"success": True, "category_id": new_id}), 201


@app.route("/admin/categories/<int:cid>", methods=["PUT"])
@login_required("admin")
def update_category(cid):
    d = request.get_json(silent=True) or {}
    name = (d.get("name") or "").strip()
    if not name:
        return fail("Category name is required")
    try:
        execute("UPDATE categories SET name=%s, description=%s, image=%s WHERE category_id=%s",
                (name, d.get("description"), d.get("image"), cid))
    except mysql.connector.IntegrityError:
        return fail("Category name already used", 409)
    return jsonify({"success": True, "message": "Category updated"})


@app.route("/admin/categories/<int:cid>", methods=["DELETE"])
@login_required("admin")
def delete_category(cid):
    used = query("""SELECT COUNT(*) AS n FROM bookings b
                    JOIN packages p ON p.package_id=b.package_id
                    WHERE p.category_id=%s""", (cid,), one=True)
    if used["n"] > 0:
        return fail("Cannot delete: this category has bookings", 409)
    _, count = execute("DELETE FROM categories WHERE category_id=%s", (cid,))
    if count == 0:
        return fail("Category not found", 404)
    return jsonify({"success": True, "message": "Category deleted"})


# ---------- admin: packages ----------
def valid_package(d):
    if d.get("name") not in ("Basic", "Standard", "Premium"):
        return "Package name must be Basic, Standard or Premium"
    try:
        if float(d.get("price")) <= 0:
            return "Price must be greater than 0"
    except (TypeError, ValueError):
        return "Enter a valid price"
    return None


@app.route("/admin/packages", methods=["POST"])
@login_required("admin")
def add_package():
    d = request.get_json(silent=True) or {}
    err = valid_package(d)
    if err:
        return fail(err)
    if not query("SELECT 1 AS x FROM categories WHERE category_id=%s", (d.get("category_id"),), one=True):
        return fail("Category not found", 404)
    new_id, _ = execute(
        "INSERT INTO packages (category_id, name, price, features) VALUES (%s,%s,%s,%s)",
        (d["category_id"], d["name"], d["price"], d.get("features")))
    return jsonify({"success": True, "package_id": new_id}), 201


@app.route("/admin/packages/<int:pid>", methods=["PUT"])
@login_required("admin")
def update_package(pid):
    d = request.get_json(silent=True) or {}
    err = valid_package(d)
    if err:
        return fail(err)
    execute("UPDATE packages SET name=%s, price=%s, features=%s WHERE package_id=%s",
            (d["name"], d["price"], d.get("features"), pid))
    return jsonify({"success": True, "message": "Package updated"})


@app.route("/admin/packages/<int:pid>", methods=["DELETE"])
@login_required("admin")
def delete_package(pid):
    used = query("SELECT COUNT(*) AS n FROM bookings WHERE package_id=%s", (pid,), one=True)
    if used["n"] > 0:
        return fail("Cannot delete: this package has bookings", 409)
    _, count = execute("DELETE FROM packages WHERE package_id=%s", (pid,))
    if count == 0:
        return fail("Package not found", 404)
    return jsonify({"success": True, "message": "Package deleted"})

# ================= PHASE 5: BOOKINGS =================
MAX_PER_DAY = 3

BOOKING_SQL = """
    SELECT b.booking_id, b.event_date, b.venue, b.guests, b.notes,
           b.total_amount, b.status, b.created_at,
           p.package_id, p.name AS package_name, p.features,
           c.name AS category_name,
           (SELECT status FROM payments WHERE booking_id=b.booking_id
            ORDER BY payment_id DESC LIMIT 1) AS payment_status
    FROM bookings b
    JOIN packages p ON p.package_id = b.package_id
    JOIN categories c ON c.category_id = p.category_id
"""


def parse_future_date(value):
    try:
        day = datetime.strptime(value or "", "%Y-%m-%d").date()
    except ValueError:
        return None, "Date must be in YYYY-MM-DD format"
    if day <= date.today():
        return None, "Event date must be a future date"
    return day, None


@app.route("/availability", methods=["GET"])
def availability():
    day, err = parse_future_date(request.args.get("date"))
    if err:
        return fail(err)
    row = query("""SELECT COUNT(*) AS n FROM bookings
                   WHERE event_date=%s AND status IN ('Pending','Confirmed')""",
                (day,), one=True)
    return jsonify({"success": True, "date": day.isoformat(),
                    "booked": row["n"], "max": MAX_PER_DAY,
                    "available": row["n"] < MAX_PER_DAY})


@app.route("/user/bookings", methods=["POST"])
@login_required("user")
def create_booking():
    d = request.get_json(silent=True) or {}
    day, err = parse_future_date(d.get("event_date"))
    if err:
        return fail(err)
    venue = (d.get("venue") or "").strip()
    if not venue:
        return fail("Venue is required")
    try:
        guests = int(d.get("guests"))
    except (TypeError, ValueError):
        return fail("Enter number of guests")
    if not 1 <= guests <= 5000:
        return fail("Guests must be between 1 and 5000")

    db = get_db()
    cur = db.cursor(dictionary=True)
    try:
        cur.execute("SELECT price FROM packages WHERE package_id=%s", (d.get("package_id"),))
        pkg = cur.fetchone()
        if not pkg:
            return fail("Package not found", 404)
        cur.execute("""SELECT COUNT(*) AS n FROM bookings
                       WHERE event_date=%s AND status IN ('Pending','Confirmed')
                       FOR UPDATE""", (day,))
        if cur.fetchone()["n"] >= MAX_PER_DAY:
            db.rollback()
            return fail("This date is fully booked, choose another date", 409)
        cur.execute("""INSERT INTO bookings
                       (user_id, package_id, event_date, venue, guests, notes, total_amount)
                       VALUES (%s,%s,%s,%s,%s,%s,%s)""",
                    (session["id"], d["package_id"], day, venue, guests,
                     d.get("notes"), pkg["price"]))
        db.commit()
        return jsonify({"success": True, "booking_id": cur.lastrowid,
                        "total_amount": float(pkg["price"]),
                        "message": "Booking created, please complete payment"}), 201
    finally:
        cur.close()
        db.close()


@app.route("/user/bookings", methods=["GET"])
@login_required("user")
def my_bookings():
    rows = query(BOOKING_SQL + " WHERE b.user_id=%s ORDER BY b.created_at DESC",
                 (session["id"],))
    return jsonify({"success": True, "bookings": rows})


@app.route("/user/bookings/<int:bid>", methods=["GET"])
@login_required("user")
def booking_details(bid):
    row = query(BOOKING_SQL + " WHERE b.booking_id=%s AND b.user_id=%s",
                (bid, session["id"]), one=True)
    if not row:
        return fail("Booking not found", 404)
    return jsonify({"success": True, "booking": row})


@app.route("/user/bookings/<int:bid>/cancel", methods=["PUT"])
@login_required("user")
def cancel_booking(bid):
    b = query("SELECT status, event_date FROM bookings WHERE booking_id=%s AND user_id=%s",
              (bid, session["id"]), one=True)
    if not b:
        return fail("Booking not found", 404)
    if b["status"] not in ("Pending", "Confirmed"):
        return fail("This booking cannot be cancelled", 409)
    if date.fromisoformat(b["event_date"]) <= date.today():
        return fail("Past events cannot be cancelled", 409)
    execute("UPDATE bookings SET status='Cancelled' WHERE booking_id=%s", (bid,))
    return jsonify({"success": True, "message": "Booking cancelled"})


# ---------- admin ----------
@app.route("/admin/bookings", methods=["GET"])
@login_required("admin")
def admin_bookings():
    status = request.args.get("status")
    sql = """SELECT b.booking_id, b.event_date, b.venue, b.guests, b.total_amount,
                    b.status, b.created_at, u.name AS user_name, u.email AS user_email,
                    u.phone AS user_phone, p.name AS package_name, c.name AS category_name,
                    (SELECT status FROM payments WHERE booking_id=b.booking_id
                     ORDER BY payment_id DESC LIMIT 1) AS payment_status
             FROM bookings b
             JOIN users u ON u.user_id = b.user_id
             JOIN packages p ON p.package_id = b.package_id
             JOIN categories c ON c.category_id = p.category_id"""
    params = ()
    if status in ("Pending", "Confirmed", "Cancelled", "Completed"):
        sql += " WHERE b.status=%s"
        params = (status,)
    rows = query(sql + " ORDER BY b.created_at DESC", params)
    return jsonify({"success": True, "bookings": rows})


@app.route("/admin/bookings/<int:bid>/status", methods=["PUT"])
@login_required("admin")
def admin_update_status(bid):
    d = request.get_json(silent=True) or {}
    new = d.get("status")
    if new not in ("Confirmed", "Cancelled", "Completed"):
        return fail("Status must be Confirmed, Cancelled or Completed")
    b = query("SELECT status FROM bookings WHERE booking_id=%s", (bid,), one=True)
    if not b:
        return fail("Booking not found", 404)
    if b["status"] in ("Cancelled", "Completed"):
        return fail(f"A {b['status']} booking cannot be changed", 409)
    execute("UPDATE bookings SET status=%s WHERE booking_id=%s", (new, bid))
    return jsonify({"success": True, "message": f"Booking marked {new}"})

# ================= PHASE 6: PAYMENTS =================
rzp = razorpay.Client(auth=(os.getenv("RAZORPAY_KEY_ID"),
                            os.getenv("RAZORPAY_KEY_SECRET")))


@app.route("/payment/create-order", methods=["POST"])
@login_required("user")
def create_order():
    d = request.get_json(silent=True) or {}
    b = query("""SELECT booking_id, total_amount, status FROM bookings
                 WHERE booking_id=%s AND user_id=%s""",
              (d.get("booking_id"), session["id"]), one=True)
    if not b:
        return fail("Booking not found", 404)
    if b["status"] != "Pending":
        return fail("Only pending bookings can be paid", 409)
    already = query("SELECT 1 AS x FROM payments WHERE booking_id=%s AND status='Paid'",
                    (b["booking_id"],), one=True)
    if already:
        return fail("This booking is already paid", 409)

    amount_paise = int(round(b["total_amount"] * 100))
    try:
        order = rzp.order.create({
            "amount": amount_paise,
            "currency": "INR",
            "receipt": f"booking_{b['booking_id']}",
        })
    except Exception as e:
        print("Razorpay order error:", e)
        return fail("Could not create payment order", 502)

    execute("""INSERT INTO payments (booking_id, razorpay_order_id, amount, status)
               VALUES (%s,%s,%s,'Created')""",
            (b["booking_id"], order["id"], b["total_amount"]))
    return jsonify({"success": True, "order_id": order["id"],
                    "amount": amount_paise, "currency": "INR",
                    "key_id": os.getenv("RAZORPAY_KEY_ID")})


@app.route("/payment/verify", methods=["POST"])
@login_required("user")
def verify_payment():
    d = request.get_json(silent=True) or {}
    order_id = d.get("razorpay_order_id")
    payment_id = d.get("razorpay_payment_id")
    signature = d.get("razorpay_signature")
    if not (order_id and payment_id and signature):
        return fail("Payment details missing")

    pay = query("""SELECT p.payment_id, p.booking_id, p.status
                   FROM payments p JOIN bookings b ON b.booking_id = p.booking_id
                   WHERE p.razorpay_order_id=%s AND b.user_id=%s""",
                (order_id, session["id"]), one=True)
    if not pay:
        return fail("Payment order not found", 404)
    if pay["status"] == "Paid":
        return jsonify({"success": True, "booking_id": pay["booking_id"],
                        "message": "Payment already verified"})

    try:
        rzp.utility.verify_payment_signature({
            "razorpay_order_id": order_id,
            "razorpay_payment_id": payment_id,
            "razorpay_signature": signature,
        })
    except razorpay.errors.SignatureVerificationError:
        execute("UPDATE payments SET status='Failed' WHERE payment_id=%s AND status='Created'",
                (pay["payment_id"],))
        return fail("Payment verification failed", 400)

    db = get_db()
    cur = db.cursor()
    try:
        cur.execute("""UPDATE payments SET status='Paid', razorpay_payment_id=%s
                       WHERE payment_id=%s""", (payment_id, pay["payment_id"]))
        cur.execute("""UPDATE bookings SET status='Confirmed'
                       WHERE booking_id=%s AND status='Pending'""", (pay["booking_id"],))
        db.commit()
    finally:
        cur.close()
        db.close()
    return jsonify({"success": True, "booking_id": pay["booking_id"],
                    "message": "Payment successful, booking confirmed"})

# ================= PHASE 7: RECEIPT, REVIEWS, STATS =================
@app.route("/user/bookings/<int:bid>/receipt", methods=["GET"])
@login_required("user")
def receipt(bid):
    row = query("""
        SELECT b.booking_id, b.event_date, b.venue, b.guests, b.total_amount,
               u.name AS user_name, u.email AS user_email,
               p.name AS package_name, c.name AS category_name,
               pay.razorpay_order_id, pay.razorpay_payment_id, pay.created_at AS paid_on
        FROM bookings b
        JOIN users u ON u.user_id = b.user_id
        JOIN packages p ON p.package_id = b.package_id
        JOIN categories c ON c.category_id = p.category_id
        JOIN payments pay ON pay.booking_id = b.booking_id AND pay.status = 'Paid'
        WHERE b.booking_id=%s AND b.user_id=%s
        LIMIT 1
    """, (bid, session["id"]), one=True)
    if not row:
        return fail("Receipt is available only for paid bookings", 404)

    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, topMargin=40, bottomMargin=40,
                            title=f"Receipt OEP-{row['booking_id']:05d}")
    styles = getSampleStyleSheet()
    data = [
        ["Receipt No", f"OEP-{row['booking_id']:05d}"],
        ["Paid On", row["paid_on"][:10]],
        ["Customer", row["user_name"]],
        ["Email", row["user_email"]],
        ["Event", f"{row['category_name']} ({row['package_name']} package)"],
        ["Event Date", row["event_date"]],
        ["Venue", row["venue"]],
        ["Guests", str(row["guests"])],
        ["Order ID", row["razorpay_order_id"]],
        ["Payment ID", row["razorpay_payment_id"]],
        ["Amount Paid", f"Rs. {row['total_amount']:,.2f}"],
    ]
    table = Table(data, colWidths=[130, 350])
    table.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME", (1, -1), (1, -1), "Helvetica-Bold"),
        ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.whitesmoke, colors.white]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
        ("PADDING", (0, 0), (-1, -1), 8),
    ]))
    doc.build([
        Paragraph("Online Event Planner", styles["Title"]),
        Paragraph("Payment Receipt", styles["Heading2"]),
        HRFlowable(width="100%", color=colors.grey),
        Spacer(1, 14), table, Spacer(1, 20),
        Paragraph("Thank you for booking with us. This is a computer generated receipt.",
                  styles["Italic"]),
    ])
    buf.seek(0)
    return send_file(buf, mimetype="application/pdf", as_attachment=True,
                     download_name=f"receipt_{bid}.pdf")


# ---------- reviews ----------
REVIEW_FROM = """
    FROM reviews r
    JOIN users u ON u.user_id = r.user_id
    JOIN bookings b ON b.booking_id = r.booking_id
    JOIN packages p ON p.package_id = b.package_id
    JOIN categories c ON c.category_id = p.category_id
"""


@app.route("/user/reviews", methods=["POST"])
@login_required("user")
def add_review():
    d = request.get_json(silent=True) or {}
    try:
        rating = int(d.get("rating"))
    except (TypeError, ValueError):
        return fail("Rating must be a number from 1 to 5")
    if not 1 <= rating <= 5:
        return fail("Rating must be from 1 to 5")
    comment = (d.get("comment") or "").strip()
    if len(comment) > 500:
        return fail("Comment must be under 500 characters")

    b = query("SELECT status FROM bookings WHERE booking_id=%s AND user_id=%s",
              (d.get("booking_id"), session["id"]), one=True)
    if not b:
        return fail("Booking not found", 404)
    if b["status"] != "Completed":
        return fail("You can review only completed events", 409)
    try:
        new_id, _ = execute(
            "INSERT INTO reviews (user_id, booking_id, rating, comment) VALUES (%s,%s,%s,%s)",
            (session["id"], d["booking_id"], rating, comment or None))
    except mysql.connector.IntegrityError:
        return fail("You already reviewed this booking", 409)
    return jsonify({"success": True, "review_id": new_id,
                    "message": "Thank you for your review"}), 201


@app.route("/user/reviews", methods=["GET"])
@login_required("user")
def my_reviews():
    rows = query("""SELECT review_id, booking_id, rating, comment, created_at
                    FROM reviews WHERE user_id=%s ORDER BY created_at DESC""",
                 (session["id"],))
    return jsonify({"success": True, "reviews": rows})


@app.route("/reviews", methods=["GET"])
def public_reviews():
    cid = request.args.get("category_id", type=int)
    where, params = "", ()
    if cid:
        where, params = " WHERE c.category_id=%s", (cid,)
    rows = query("""SELECT r.review_id, r.rating, r.comment, r.created_at,
                           u.name AS user_name, c.name AS category_name,
                           p.name AS package_name """
                 + REVIEW_FROM + where + " ORDER BY r.created_at DESC LIMIT 50", params)
    stats = query("SELECT COUNT(*) AS total, ROUND(AVG(r.rating),1) AS average "
                  + REVIEW_FROM + where, params, one=True)
    return jsonify({"success": True, "total": stats["total"],
                    "average": stats["average"], "reviews": rows})


@app.route("/admin/reviews", methods=["GET"])
@login_required("admin")
def admin_reviews():
    rows = query("""SELECT r.review_id, r.rating, r.comment, r.created_at,
                           u.name AS user_name, c.name AS category_name """
                 + REVIEW_FROM + " ORDER BY r.created_at DESC")
    return jsonify({"success": True, "reviews": rows})


@app.route("/admin/reviews/<int:rid>", methods=["DELETE"])
@login_required("admin")
def admin_delete_review(rid):
    _, count = execute("DELETE FROM reviews WHERE review_id=%s", (rid,))
    if count == 0:
        return fail("Review not found", 404)
    return jsonify({"success": True, "message": "Review deleted"})


# ---------- admin dashboard ----------
@app.route("/admin/stats", methods=["GET"])
@login_required("admin")
def admin_stats():
    users = query("SELECT COUNT(*) AS n FROM users", one=True)["n"]
    by_status = {s: 0 for s in ("Pending", "Confirmed", "Completed", "Cancelled")}
    for r in query("SELECT status, COUNT(*) AS n FROM bookings GROUP BY status"):
        by_status[r["status"]] = r["n"]

    paid = """FROM payments pay JOIN bookings b ON b.booking_id = pay.booking_id
              WHERE pay.status='Paid' AND b.status IN ('Confirmed','Completed')"""
    revenue = query("SELECT COALESCE(SUM(pay.amount),0) AS total " + paid, one=True)["total"]
    monthly = query("""SELECT YEAR(pay.created_at) AS year, MONTH(pay.created_at) AS month,
                              SUM(pay.amount) AS revenue """ + paid +
                    " GROUP BY YEAR(pay.created_at), MONTH(pay.created_at)"
                    " ORDER BY year DESC, month DESC LIMIT 6")

    top = query("""
        SELECT c.name, COUNT(DISTINCT b.booking_id) AS bookings,
               COALESCE(SUM(CASE WHEN pay.status='Paid' THEN pay.amount END),0) AS revenue
        FROM categories c
        LEFT JOIN packages p ON p.category_id = c.category_id
        LEFT JOIN bookings b ON b.package_id = p.package_id AND b.status <> 'Cancelled'
        LEFT JOIN payments pay ON pay.booking_id = b.booking_id
        GROUP BY c.category_id, c.name
        ORDER BY bookings DESC, c.name LIMIT 5
    """)
    recent = query("""
        SELECT b.booking_id, u.name AS user_name, c.name AS category_name,
               b.total_amount, b.status, b.created_at
        FROM bookings b
        JOIN users u ON u.user_id = b.user_id
        JOIN packages p ON p.package_id = b.package_id
        JOIN categories c ON c.category_id = p.category_id
        ORDER BY b.created_at DESC LIMIT 5
    """)
    rating = query("SELECT COUNT(*) AS total, ROUND(AVG(rating),1) AS average FROM reviews",
                   one=True)
    return jsonify({
        "success": True,
        "total_users": users,
        "total_bookings": sum(by_status.values()),
        "bookings_by_status": by_status,
        "total_revenue": revenue,
        "monthly_revenue": monthly,
        "top_categories": top,
        "recent_bookings": recent,
        "reviews": rating,
    })

# ================= DEMO PAYMENT (temporary) =================
@app.route("/payment/demo-pay", methods=["POST"])
@login_required("user")
def demo_pay():
    if os.getenv("DEMO_PAYMENT", "false").lower() != "true":
        return fail("Demo payment is disabled", 403)
    d = request.get_json(silent=True) or {}
    method = d.get("method") if d.get("method") in ("UPI", "CARD", "NETBANKING") else "UPI"
    b = query("""SELECT booking_id, total_amount, status FROM bookings
                 WHERE booking_id=%s AND user_id=%s""",
              (d.get("booking_id"), session["id"]), one=True)
    if not b:
        return fail("Booking not found", 404)
    if b["status"] != "Pending":
        return fail("Only pending bookings can be paid", 409)
    if query("SELECT 1 AS x FROM payments WHERE booking_id=%s AND status='Paid'",
             (b["booking_id"],), one=True):
        return fail("This booking is already paid", 409)

    db = get_db()
    cur = db.cursor()
    try:
        cur.execute("""INSERT INTO payments
                       (booking_id, razorpay_order_id, razorpay_payment_id, amount, status)
                       VALUES (%s,%s,%s,%s,'Paid')""",
                        (b["booking_id"], f"DEMO-{method}-ORD-{b['booking_id']}",
                     f"DEMO-{method}-{int(time.time())}", b["total_amount"]))
        cur.execute("UPDATE bookings SET status='Confirmed' WHERE booking_id=%s",
                    (b["booking_id"],))
        db.commit()
    finally:
        cur.close()
        db.close()
    return jsonify({"success": True, "booking_id": b["booking_id"],
                    "message": "Demo payment successful, booking confirmed"})

# ================= FORGOT PASSWORD =================
def start_reset(role):
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    if not EMAIL_RE.match(email):
        return fail("Enter a valid email")
    found = query(f"SELECT 1 AS x FROM {TABLES[role]} WHERE email=%s", (email,), one=True)
    if found:
        otp = genotp()
        sent = send_mail(email, "Online Event Planner - Password reset OTP",
                         f"Your OTP is {otp}. It is valid for 5 minutes.")
        if not sent:
            return fail("Could not send OTP email", 500)
        session["reset_" + role] = {"email": email, "otp": otp,
                                    "expires": time.time() + OTP_TTL, "tries": 0}
    return jsonify({"success": True,
                    "message": "If this email is registered, an OTP has been sent"})


def finish_reset(role):
    data = request.get_json(silent=True) or {}
    key = "reset_" + role
    pending = session.get(key)
    if not pending:
        return fail("Request an OTP first")
    if time.time() > pending["expires"]:
        session.pop(key, None)
        return fail("OTP expired, request a new one")
    pending["tries"] += 1
    if pending["tries"] > 5:
        session.pop(key, None)
        return fail("Too many wrong attempts, request a new OTP")
    session[key] = pending
    if (data.get("otp") or "").strip() != pending["otp"]:
        return fail("Wrong OTP")
    password = data.get("password") or ""
    if len(password) < 6:
        return fail("Password must be at least 6 characters")
    hashed = bcrypt.generate_password_hash(password).decode("utf-8")
    execute(f"UPDATE {TABLES[role]} SET password=%s WHERE email=%s",
            (hashed, pending["email"]))
    session.pop(key, None)
    return jsonify({"success": True, "message": "Password updated, please login"})


@app.route("/user/forgot-password", methods=["POST"])
def user_forgot():
    return start_reset("user")


@app.route("/user/reset-password", methods=["POST"])
def user_reset():
    return finish_reset("user")


@app.route("/admin/forgot-password", methods=["POST"])
def admin_forgot():
    return start_reset("admin")


@app.route("/admin/reset-password", methods=["POST"])
def admin_reset():
    return finish_reset("admin")












if __name__ == "__main__":
    app.run(debug=True)