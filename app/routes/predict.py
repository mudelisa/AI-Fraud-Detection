from flask import Blueprint, request, jsonify
from app.services.ml_service import predict_transaction
from app.models.transaction import Transaction
from app import db

import uuid

predict_bp = Blueprint("predict", __name__)


@predict_bp.route("/predict", methods=["POST"])
def predict():

    try:

        data = request.get_json()

        # VALIDATION
        if not data:
            return jsonify({
                "status": "error",
                "message": "No input data provided"
            }), 400

        if "features" not in data:
            return jsonify({
                "status": "error",
                "message": "Missing features field"
            }), 400

        transaction_features = data["features"]

        # ML PREDICTION
        result = predict_transaction(transaction_features)

        risk_score = float(result["risk_score"])
        threat_level = result["threat_level"]

        if risk_score >= 85:
            status = "BLOCKED"
        elif risk_score >= 50:
            status = "REVIEW"
        else:
            status = "APPROVED"

        # CREATE TRANSACTION
        transaction = Transaction(

            transaction_id=str(uuid.uuid4()),

            amount=float(transaction_features[-1]),

            prediction=int(result["prediction"]),

            risk_score=risk_score,

            threat_level=threat_level,

            status=status,

            ip_address=request.remote_addr,

            is_fraud=bool(result["prediction"])
        )

        # SAVE DATABASE
        db.session.add(transaction)
        db.session.commit()

        # RESPONSE
        return jsonify({

            "status": "success",

            "transaction": {

                "transaction_id": transaction.transaction_id,

                "amount": transaction.amount,

                "prediction": transaction.prediction,

                "risk_score": transaction.risk_score,

                "threat_level": transaction.threat_level,

                "status_decision": transaction.status,

                "is_fraud": transaction.is_fraud,

                "ip_address": transaction.ip_address
            }

        }), 200

    except Exception as e:

        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500