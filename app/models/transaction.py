from app import db
from datetime import datetime

class Transaction(db.Model):

    __tablename__ = "transactions"

    id = db.Column(db.Integer, primary_key=True)

    transaction_id = db.Column(
        db.String(100),
        unique=True
    )

    amount = db.Column(
        db.Float,
        nullable=False
    )

    prediction = db.Column(db.Integer)
    risk_score = db.Column(db.Float)
    threat_level = db.Column(db.String(20))
    status = db.Column(db.String(20))
    security_action = db.Column(db.String(50))
    decision_reason = db.Column(db.Text)
    review_status = db.Column(db.String(30), default="NOT_REQUIRED")
    reviewed_by = db.Column(db.String(80), nullable=True)
    reviewed_at = db.Column(db.DateTime, nullable=True)
    review_note = db.Column(db.Text, nullable=True)

    timestamp = db.Column(
        db.DateTime,
        default=datetime.utcnow
    )

    ip_address = db.Column(db.String(100))
    is_fraud = db.Column(db.Boolean)

    def __repr__(self):
        return f"<Transaction {self.transaction_id}>"