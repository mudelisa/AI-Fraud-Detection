import os

from app import create_app, db
from app.models.user import User

print("Starting app...")

app = create_app()

print("App created!")

with app.app_context():
    print("Creating database tables...")
    db.create_all()
    print("Database tables created!")
     # Yeni bir admin kullanıcısı ekle
    admin = User(username=os.environ["ADMIN_USERNAME"])
    admin.set_password(os.environ["ADMIN_PASSWORD"])
    
    db.session.add(admin)
    db.session.commit()
    print("Admin successfully created!")


   