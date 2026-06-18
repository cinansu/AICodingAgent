from flask import Flask, request, jsonify

app = Flask(__name__)

# In-memory storage
users = []
user_id_counter = 1

@app.route('/hello', methods=['GET'])
def hello():
    """Returns a simple greeting message."""
    return jsonify({"message": "Hello, World!"}), 200

@app.route('/users', methods=['GET'])
def get_users():
    """Returns all users."""
    return jsonify(users), 200

@app.route('/users', methods=['POST'])
def create_user():
    """Creates a new user."""
    global user_id_counter
    
    # Validate request body
    if not request.is_json:
        return jsonify({"error": "Request must be JSON"}), 400
    
    data = request.get_json()
    
    # Validate required fields
    if 'name' not in data:
        return jsonify({"error": "Name is required"}), 400
    
    if 'email' not in data:
        return jsonify({"error": "Email is required"}), 400
    
    # Validate field types
    if not isinstance(data['name'], str) or not data['name'].strip():
        return jsonify({"error": "Name must be a non-empty string"}), 400
    
    if not isinstance(data['email'], str) or not data['email'].strip():
        return jsonify({"error": "Email must be a non-empty string"}), 400
    
    # Check for duplicate email
    for user in users:
        if user['email'] == data['email']:
            return jsonify({"error": "Email already exists"}), 409
    
    # Create new user
    new_user = {
        'id': user_id_counter,
        'name': data['name'].strip(),
        'email': data['email'].strip()
    }
    
    users.append(new_user)
    user_id_counter += 1
    
    return jsonify(new_user), 201

@app.errorhandler(404)
def not_found(error):
    """Handle 404 errors."""
    return jsonify({"error": "Resource not found"}), 404

@app.errorhandler(405)
def method_not_allowed(error):
    """Handle 405 errors."""
    return jsonify({"error": "Method not allowed"}), 405

@app.errorhandler(500)
def internal_error(error):
    """Handle 500 errors."""
    return jsonify({"error": "Internal server error"}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)