import uuid
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app import db, socketio
from app.models.transaction import Transaction
from app.models.user import User
from app.services.ml_service import predict_transaction
from app.services.audit_service import create_audit_log


transactions_bp = Blueprint("transactions", __name__)

TR_TZ = ZoneInfo("Europe/Istanbul")


def format_tr_time(dt):
    """
    Database içindeki zamanı Türkiye saatine çevirip frontend'e düzgün string döndürür.
    DB'deki naive datetime değerlerini UTC kabul eder.
    """
    if not dt:
        return None

    if isinstance(dt, str):
        return dt

    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)

    return dt.astimezone(TR_TZ).strftime("%Y-%m-%d %H:%M:%S")


def safe_int_prediction(value):
    """
    Eski kayıtlarda prediction alanı 'No Prediction' gibi string olabiliyor.
    Bu fonksiyon backend'in çökmesini engeller.
    """
    try:
        return int(value)
    except (TypeError, ValueError):
        return 0


def safe_float(value, default=0.0):
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def determine_security_status(risk_score, threat_level=None):
    """
    Risk skoru ve tehdit seviyesine göre güvenlik kararı üretir.
    HIGH   -> BLOCKED
    MEDIUM -> REVIEW
    LOW    -> APPROVED
    """
    if threat_level == "HIGH":
        return "BLOCKED"

    if threat_level == "MEDIUM":
        return "REVIEW"

    risk_score = safe_float(risk_score)

    if risk_score >= 85:
        return "BLOCKED"
    elif risk_score >= 50:
        return "REVIEW"
    else:
        return "APPROVED"


def build_security_decision(risk_score, threat_level, amount):
    """
    Sadece sınıflandırma değil, gerçek güvenlik aksiyonu üretir.
    """
    risk_score = safe_float(risk_score)
    amount = safe_float(amount)

    reasons = []

    if amount >= 4000:
        reasons.append("High transaction amount detected")

    if risk_score >= 85 or threat_level == "HIGH":
        return {
            "status": "BLOCKED",
            "security_action": "DENY_TRANSACTION",
            "decision_reason": "; ".join(reasons + [
                "High fraud risk detected",
                "Transaction automatically blocked"
            ])
        }

    if risk_score >= 50 or threat_level == "MEDIUM":
        return {
            "status": "REVIEW",
            "security_action": "HOLD_FOR_MANUAL_REVIEW",
            "decision_reason": "; ".join(reasons + [
                "Medium fraud risk detected",
                "Transaction moved to review queue"
            ])
        }

    return {
        "status": "APPROVED",
        "security_action": "ALLOW_TRANSACTION",
        "decision_reason": "Low fraud risk detected; transaction approved"
    }


def build_initial_review_status(security_status):
    """
    İlk sistem kararına göre review durumunu üretir.
    """
    if security_status == "REVIEW":
        return "PENDING"

    if security_status == "BLOCKED":
        return "AUTO_BLOCKED"

    return "NOT_REQUIRED"


def get_current_user():
    """
    JWT içindeki kullanıcı id'sine göre kullanıcıyı güvenli şekilde getirir.
    """
    try:
        user_id = get_jwt_identity()

        if not user_id:
            return None

        return db.session.get(User, int(user_id))

    except Exception:
        return None


def serialize_transaction(t):
    """
    Transaction objesini frontend'in rahat okuyacağı JSON formatına çevirir.
    """
    prediction_value = safe_int_prediction(t.prediction)
    risk_score = safe_float(t.risk_score)
    security_status = t.status or determine_security_status(risk_score, t.threat_level)

    return {
        "id": t.id,
        "transaction_id": t.transaction_id,
        "amount": safe_float(t.amount),
        "prediction": prediction_value,
        "risk_score": risk_score,
        "threat_level": t.threat_level,
        "status": security_status,
        "status_decision": security_status,
        "security_action": getattr(t, "security_action", None),
        "decision_reason": getattr(t, "decision_reason", None),
        "review_status": getattr(t, "review_status", None),
        "reviewed_by": getattr(t, "reviewed_by", None),
        "reviewed_at": format_tr_time(getattr(t, "reviewed_at", None)),
        "review_note": getattr(t, "review_note", None),
        "timestamp": format_tr_time(t.timestamp),
        "ip_address": t.ip_address,
        "is_fraud": bool(t.is_fraud) if t.is_fraud is not None else bool(prediction_value)
    }


@transactions_bp.route("/transactions", methods=["GET", "POST"])
@jwt_required()
def handle_transactions():
    if request.method == "POST":
        data = request.get_json() or {}

        if "features" in data:
            features = data["features"]

            if not isinstance(features, list):
                return jsonify({
                    "status": "error",
                    "message": "features must be a list"
                }), 400

            if len(features) != 30:
                return jsonify({
                    "status": "error",
                    "message": "features must contain exactly 30 values: Time, V1-V28, Amount"
                }), 400

            amount = safe_float(features[-1])

        else:
            amount = safe_float(data.get("amount", 0.0))
            features = [0.0] * 29 + [amount]

        result = predict_transaction(features)

        prediction_value = safe_int_prediction(result.get("prediction"))
        risk_score = safe_float(result.get("risk_score"))
        threat_level = result.get("threat_level") or "LOW"

        decision = build_security_decision(risk_score, threat_level, amount)

        security_status = decision["status"]
        security_action = decision["security_action"]
        decision_reason = decision["decision_reason"]
        review_status = build_initial_review_status(security_status)

        current_time = datetime.now(timezone.utc)

        new_t = Transaction(
            transaction_id=str(uuid.uuid4()),
            amount=amount,
            prediction=prediction_value,
            risk_score=risk_score,
            threat_level=threat_level,
            status=security_status,
            security_action=security_action,
            decision_reason=decision_reason,
            review_status=review_status,
            ip_address=request.remote_addr,
            is_fraud=bool(prediction_value),
            timestamp=current_time
        )

        user = get_current_user()

        if security_status == "BLOCKED":
            action = "TRANSACTION_BLOCKED"
        elif security_status == "REVIEW":
            action = "TRANSACTION_REVIEW"
        else:
            action = "TRANSACTION_APPROVED"

        db.session.add(new_t)

        create_audit_log(
            action=action,
            user_id=user.id if user else None,
            username=user.username if user else None,
            ip_address=request.remote_addr,
            details={
                "transaction_id": new_t.transaction_id,
                "amount": amount,
                "prediction": prediction_value,
                "risk_score": risk_score,
                "threat_level": threat_level,
                "status": security_status,
                "security_action": security_action,
                "review_status": review_status
            },
            auto_commit=False
        )

        db.session.commit()

        payload = serialize_transaction(new_t)

        socketio.emit("new_transaction_broadcast", payload)

        return jsonify({
            "message": "AI Processed and Broadcasted!",
            "transaction": payload
        }), 201

    transactions = Transaction.query.order_by(Transaction.id.desc()).all()

    return jsonify([serialize_transaction(t) for t in transactions])


@transactions_bp.route("/transactions/high-risk", methods=["GET"])
@jwt_required()
def get_high_risk_transactions():
    transactions = (
        Transaction.query
        .filter(Transaction.threat_level.in_(["HIGH", "MEDIUM"]))
        .order_by(Transaction.id.desc())
        .all()
    )

    return jsonify([serialize_transaction(t) for t in transactions])


@transactions_bp.route("/transactions/<transaction_id>/review", methods=["PUT"])
@jwt_required()
def review_transaction(transaction_id):
    """
    REVIEW durumundaki işlemin dashboard üzerinden manuel APPROVED veya BLOCKED yapılmasını sağlar.
    """
    data = request.get_json() or {}

    decision = data.get("decision")
    note = data.get("note", "")

    if decision not in ["APPROVE", "BLOCK"]:
        return jsonify({
            "status": "error",
            "message": "decision must be either APPROVE or BLOCK"
        }), 400

    transaction = Transaction.query.filter_by(transaction_id=transaction_id).first()

    if not transaction:
        return jsonify({
            "status": "error",
            "message": "Transaction not found"
        }), 404

    current_status = transaction.status
    current_review_status = transaction.review_status

    if current_status != "REVIEW" and current_review_status != "PENDING":
        return jsonify({
            "status": "error",
            "message": "Only REVIEW transactions can be manually reviewed",
            "current_status": current_status,
            "review_status": current_review_status
        }), 400

    user = get_current_user()
    now = datetime.now(timezone.utc)

    if decision == "APPROVE":
        transaction.status = "APPROVED"
        transaction.security_action = "ALLOW_TRANSACTION"
        transaction.review_status = "MANUALLY_APPROVED"
        transaction.decision_reason = "Manual analyst approval; transaction allowed after review"
        audit_action = "MANUAL_REVIEW_APPROVED"
    else:
        transaction.status = "BLOCKED"
        transaction.security_action = "DENY_TRANSACTION"
        transaction.review_status = "MANUALLY_BLOCKED"
        transaction.decision_reason = "Manual analyst block; transaction denied after review"
        audit_action = "MANUAL_REVIEW_BLOCKED"

    transaction.reviewed_by = user.username if user else "unknown"
    transaction.reviewed_at = now
    transaction.review_note = note

    create_audit_log(
        action=audit_action,
        user_id=user.id if user else None,
        username=user.username if user else None,
        ip_address=request.remote_addr,
        details={
            "transaction_id": transaction.transaction_id,
            "manual_decision": decision,
            "new_status": transaction.status,
            "security_action": transaction.security_action,
            "review_note": note
        },
        auto_commit=False
    )

    db.session.commit()

    payload = serialize_transaction(transaction)

    socketio.emit("transaction_updated_broadcast", payload)

    return jsonify({
        "status": "success",
        "message": "Manual review decision applied",
        "transaction": payload
    }), 200


@transactions_bp.route("/transactions/<transaction_id>", methods=["GET"])
@jwt_required()
def get_transaction(transaction_id):
    transaction = Transaction.query.filter_by(transaction_id=transaction_id).first()

    if not transaction:
        return jsonify({
            "status": "error",
            "message": "Transaction not found"
        }), 404

    return jsonify(serialize_transaction(transaction))