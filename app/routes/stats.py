from flask import Blueprint, jsonify
from app.models.transaction import Transaction
from flask_jwt_extended import jwt_required

stats_bp = Blueprint("stats", __name__)

@stats_bp.route("/stats", methods=["GET"])
@jwt_required()
def get_stats():
    total_transactions = Transaction.query.count()

    fraud_transactions = Transaction.query.filter_by(is_fraud=True).count()
    safe_transactions = Transaction.query.filter_by(is_fraud=False).count()

    high_risk_transactions = Transaction.query.filter_by(threat_level="HIGH").count()
    medium_risk_transactions = Transaction.query.filter_by(threat_level="MEDIUM").count() # GRAFİK İÇİN EKLENDİ
    low_risk_transactions = Transaction.query.filter_by(threat_level="LOW").count()

    approved_transactions = Transaction.query.filter_by(status="APPROVED").count()
    review_transactions = Transaction.query.filter_by(status="REVIEW").count()
    blocked_transactions = Transaction.query.filter_by(status="BLOCKED").count()

    # FRAUD RATE
    fraud_rate = 0
    if total_transactions > 0:
        fraud_rate = round((fraud_transactions / total_transactions) * 100, 2)

    return jsonify({
        "total_transactions": total_transactions,
        "fraud_transactions": fraud_transactions,
        "safe_transactions": safe_transactions,
        "high_risk_transactions": high_risk_transactions,
        "medium_risk_transactions": medium_risk_transactions,
        "low_risk_transactions": low_risk_transactions,
        "fraud_rate": fraud_rate,
        "approved_transactions": approved_transactions,
        "review_transactions": review_transactions,
        "blocked_transactions": blocked_transactions,
    })