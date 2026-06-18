from flask import Flask, request, jsonify

app = Flask(__name__)

# In-memory storage for users
users = {}
next_user_id = 1

@app.route('/hello', methods=['GET'])
def hello():
    """Return a simple greeting."""
    return jsonify({"message": "Hello, World!"}), 200

@app.route('/users', methods=['GET'])
def get_users():
    """Return all users."""
    return jsonify({"users": list(users.values())}), 200

@app.route('/users', methods=['POST'])
def create_user():
    """Create a new user."""
    global next_user_id

    data = request.get_json()
    if not data:
        return jsonify({"error": "Request body must be JSON"}), 400

    name = data.get('name')
    email = data.get('email')

    if not name:
        return jsonify({"error": "Name is required"}), 400
    if not email:
        return jsonify({"error": "Email is required"}), 400

    # Check for duplicate emails
    for user in users.values():
        if user['email'] == email:
            return jsonify({"error": "Email already exists"}), 409

    user_id = next_user_id
    users[user_id] = {
        "id": user_id,
        "name": name,
        "email": email
    }
    next_user_id += 1

    return jsonify(users[user_id]), 201

@app.errorhandler(404)
def not_found(error):
    return jsonify({"error": "Not found"}), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({"error": "Internal server error"}), 500

if __name__ == '__main__':
    app.run(debug=True)