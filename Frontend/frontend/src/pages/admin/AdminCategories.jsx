import { useEffect, useState } from "react";
import api, { errMsg } from "../../api";

const EMPTY_PKG = { name: "Basic", price: "", features: "" };

function Packages({ category, onMsg }) {
  const [pkgs, setPkgs] = useState([]);
  const [edit, setEdit] = useState({});
  const [add, setAdd] = useState(EMPTY_PKG);

  const load = async () => {
    try {
      const { data } = await api.get(`/categories/${category.category_id}`);
      setPkgs(data.packages);
      setEdit({});
    } catch (e) {
      onMsg("err", errMsg(e));
    }
  };

  useEffect(() => { load(); }, [category.category_id]); // eslint-disable-line

  const val = (p, k) => edit[p.package_id]?.[k] ?? p[k] ?? "";
  const setVal = (p, k, v) =>
    setEdit({ ...edit, [p.package_id]: { ...edit[p.package_id], [k]: v } });

  const save = async (p) => {
    try {
      await api.put(`/admin/packages/${p.package_id}`, {
        name: p.name, price: val(p, "price"), features: val(p, "features"),
      });
      onMsg("ok", `${p.name} package updated`);
      load();
    } catch (e) {
      onMsg("err", errMsg(e));
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete the ${p.name} package?`)) return;
    try {
      await api.delete(`/admin/packages/${p.package_id}`);
      onMsg("ok", "Package deleted");
      load();
    } catch (e) {
      onMsg("err", errMsg(e));
    }
  };

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/packages", { ...add, category_id: category.category_id });
      onMsg("ok", "Package added");
      setAdd(EMPTY_PKG);
      load();
    } catch (err) {
      onMsg("err", errMsg(err));
    }
  };

  return (
    <div className="pkgs">
      {pkgs.map((p) => (
        <div key={p.package_id} className="pkgrow">
          <strong>{p.name}</strong>
          <input type="number" value={val(p, "price")} onChange={(e) => setVal(p, "price", e.target.value)} />
          <input value={val(p, "features")} onChange={(e) => setVal(p, "features", e.target.value)}
            placeholder="Features, comma separated" />
          <button className="btn small" onClick={() => save(p)}>Save</button>
          <button className="btn small danger" onClick={() => remove(p)}>Delete</button>
        </div>
      ))}
      <form className="pkgrow" onSubmit={create}>
        <select value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })}>
          {["Basic", "Standard", "Premium"].map((n) => <option key={n}>{n}</option>)}
        </select>
        <input type="number" placeholder="Price" value={add.price}
          onChange={(e) => setAdd({ ...add, price: e.target.value })} required />
        <input placeholder="Features, comma separated" value={add.features}
          onChange={(e) => setAdd({ ...add, features: e.target.value })} />
        <button className="btn small">Add package</button>
      </form>
    </div>
  );
}

export default function AdminCategories() {
  const [cats, setCats] = useState([]);
  const [form, setForm] = useState({ name: "", description: "" });
  const [editId, setEditId] = useState(null);
  const [open, setOpen] = useState(null);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const onMsg = (type, text) => setMsg({ type, text });

  const load = async () => {
    try {
      const { data } = await api.get("/categories");
      setCats(data.categories);
    } catch (e) {
      onMsg("err", errMsg(e));
    }
  };

  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      if (editId) {
        await api.put(`/admin/categories/${editId}`, form);
        onMsg("ok", "Category updated");
      } else {
        await api.post("/admin/categories", form);
        onMsg("ok", "Category added. Open it to add packages.");
      }
      setForm({ name: "", description: "" });
      setEditId(null);
      load();
    } catch (err) {
      onMsg("err", errMsg(err));
    }
  };

  const startEdit = (c) => {
    setEditId(c.category_id);
    setForm({ name: c.name, description: c.description || "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete category "${c.name}" and all its packages?`)) return;
    try {
      await api.delete(`/admin/categories/${c.category_id}`);
      onMsg("ok", "Category deleted");
      if (open === c.category_id) setOpen(null);
      load();
    } catch (err) {
      onMsg("err", errMsg(err));
    }
  };

  return (
    <>
      <h2>Categories & Packages</h2>
      {msg.text && <p className={msg.type}>{msg.text}</p>}

      <form className="card pkgrow" onSubmit={submit}>
        <input placeholder="Category name" value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input placeholder="Description" value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <button className="btn small">{editId ? "Update" : "Add category"}</button>
        {editId && (
          <button type="button" className="btn small danger"
            onClick={() => { setEditId(null); setForm({ name: "", description: "" }); }}>Cancel</button>
        )}
      </form>

      {cats.map((c) => (
        <div key={c.category_id} className="card booking">
          <div className="row">
            <h3>{c.name}</h3>
            <div className="actions">
              <button className="btn small" onClick={() => setOpen(open === c.category_id ? null : c.category_id)}>
                {open === c.category_id ? "Hide packages" : "Packages"}
              </button>
              <button className="btn small" onClick={() => startEdit(c)}>Edit</button>
              <button className="btn small danger" onClick={() => remove(c)}>Delete</button>
            </div>
          </div>
          <small>{c.description}</small>
          {open === c.category_id && <Packages category={c} onMsg={onMsg} />}
        </div>
      ))}
    </>
  );
}