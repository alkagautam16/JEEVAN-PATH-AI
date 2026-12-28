import os
from flask import Flask, jsonify, request
from assistant_engine import handle_assistant_query

app = Flask(__name__)


@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return response


@app.route("/api/assistant/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "service": "jeevan-path-flask-assistant",
        "geminiConfigured": bool(os.environ.get("GEMINI_API_KEY", "").strip()),
    })


@app.route("/api/assistant/chat", methods=["POST", "OPTIONS"])
def chat():
    if request.method == "OPTIONS":
        return ("", 204)

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid JSON request body."}), 400

    result = handle_assistant_query(payload)
    status_code = int(result.pop("statusCode", 200))
    return jsonify(result), status_code


if __name__ == "__main__":
    port = int(os.environ.get("FLASK_PORT", "5001"))
    app.run(host="127.0.0.1", port=port, debug=False)
