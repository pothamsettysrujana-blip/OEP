import os
import smtplib
from email.message import EmailMessage
from dotenv import load_dotenv

load_dotenv()


def send_mail(to, subject, body):
    try:
        obj = smtplib.SMTP_SSL('smtp.gmail.com', 465)
        obj.login(os.getenv('MAIL_USER'), os.getenv('MAIL_PASSWORD'))
        msg = EmailMessage()
        msg['FROM'] = os.getenv('MAIL_USER')
        msg['SUBJECT'] = subject
        msg['TO'] = to
        msg.set_content(body)
        obj.send_message(msg)
        obj.quit()
        print('Email sent')
        return True
    except Exception as e:
        print('Could not send email', str(e))
        return False