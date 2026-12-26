from flask import Flask, request, jsonify, session
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
import razorpay
from dotenv import load_dotenv
from PIL import Image
from functools import wraps
import sys
import os
import hmac
import hashlib
import pg8000.dbapi
import time
import threading

sys.path.append(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
)

app = Flask(__name__)

load_dotenv()

app.secret_key = os.getenv("FLASK_SECRET_KEY")
# Admin Authentication Configuration
ADMIN_USERNAME = os.getenv("ADMIN_USERNAME")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD")
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "None"
app.config["SESSION_COOKIE_SECURE"] = True
app.config["PERMANENT_SESSION_LIFETIME"] = 86400

CORS(
    app,
    supports_credentials=True,
    origins=[
        "https://kk-shop-eded.netlify.app",
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ]
)

# Product Image and Metadata Cache
PRODUCT_IMAGES_CACHE = None
PRODUCTS_CACHE = None

IMAGE_CACHE_LOCK = threading.Lock()


def clear_product_image_cache():

    global PRODUCT_IMAGES_CACHE, PRODUCTS_CACHE

    with IMAGE_CACHE_LOCK:
        PRODUCT_IMAGES_CACHE = None
        PRODUCTS_CACHE = None

    print("PRODUCT IMAGE CACHE CLEARED")
    print("PRODUCT METADATA CACHE CLEARED")


from database.db import (
    get_all_products,
    get_products_without_images,
    get_product_image,
    get_all_product_images,
    insert_product,
    validate_cart_items,
    delete_product,
    update_product,
    insert_order,
    get_all_orders,
    get_admin_order_details,
    cancel_order_and_restore_stock,
    get_customer_orders,
    get_customer_order_details,
    register_customer,
    get_customer_by_email,
    update_order_status,
    update_product_image,
    create_wishlist_table,
    add_to_wishlist,
    get_customer_wishlist,
    remove_from_wishlist
)

razorpay_client = razorpay.Client(
    auth=(
        os.getenv("RAZORPAY_KEY_ID"),
        os.getenv("RAZORPAY_KEY_SECRET")
    )
)

print("Razorpay Connected:", bool(razorpay_client))

@app.route("/")
def home():
    return "KK Clothes Backend is Running!"


@app.route("/api/products", methods=["GET", "POST"])
def get_products():

    global PRODUCTS_CACHE

    if request.method == "POST":

        if session.get("is_admin") is not True:
             return jsonify({
                "message": "Admin login required!"
            }), 401

        data = request.get_json() or {}

        name = data.get("name")
        price = data.get("price")
        stock = data.get("stock")
        category = data.get("category")
        image = data.get("image")
        if image and image.startswith("data:image"):
            import base64
            from io import BytesIO
            
            image_data = image.split(",", 1)[1]

            image_bytes = base64.b64decode(image_data)    
            print("Original Image Bytes:", len(image_bytes))

            img = Image.open(BytesIO(image_bytes))
            img = img.convert("RGB")

            output = BytesIO()
            img.save(output, format="JPEG", quality=20, optimize=True)
            print("Compressed Image Bytes:", len(output.getvalue()))

            print("Compressed Image Size:", len(output.getvalue()) / 1024, "KB")

            image = "data:image/jpeg;base64," + base64.b64encode(
            output.getvalue()
).decode("utf-8")
        description = data.get("description", "")

        if not name or price is None or stock is None or not category:
            return jsonify({"message": "Required product details are missing!"}), 400

        product_id = insert_product(name, price, stock, category, image, description)
        clear_product_image_cache()
        return jsonify({
            "message": "Product added successfully!",
            "id": product_id
        }), 201

    if PRODUCTS_CACHE is None:

        print("PRODUCT CACHE MISS - Loading from Neon")

        start_time = time.perf_counter()

        products = get_products_without_images()

        product_list = []

        for product in products:
            product_list.append({
            "id": product[0],
            "name": product[1],
            "price": product[2],
            "stock": product[3],
            "category": product[4],
            "description": product[5]
        })

        PRODUCTS_CACHE = product_list

        print(
        "PRODUCT CACHE LOAD TIME:",
        time.perf_counter() - start_time
    )

    else:
        print("PRODUCT CACHE HIT - Loading from Memory")

    product_list = PRODUCTS_CACHE

    return jsonify({
        "message": "Products loaded successfully!",
        "products": product_list
    })

@app.route("/api/products/<int:product_id>/image", methods=["GET"])
def get_product_image_api(product_id):

    image = get_product_image(product_id)

    if image is None:
        return jsonify({"message": "Image not found!"}), 404

    return jsonify({
        "id": product_id,
        "image": image
    })

@app.route("/api/products/images", methods=["GET"])
def get_all_product_images_api():

    global PRODUCT_IMAGES_CACHE

    start = time.perf_counter()

    with IMAGE_CACHE_LOCK:

        if PRODUCT_IMAGES_CACHE is None:

            print("IMAGE CACHE MISS - Loading from Neon")

            images = get_all_product_images()

            PRODUCT_IMAGES_CACHE = [
                {
                    "id": product_id,
                    "image": image
                }
                for product_id, image in images
            ]

        else:
            print("IMAGE CACHE HIT - Loading from Memory")

        image_list = PRODUCT_IMAGES_CACHE

    print("IMAGE API TOTAL TIME:", time.perf_counter() - start)

    return jsonify({
        "images": image_list
    })

@app.route("/api/products/<int:product_id>", methods=["DELETE"])
def remove_product(product_id):
    if session.get("is_admin") is not True:
        return jsonify({
            "message": "Admin login required!"
        }), 401

    delete_product(product_id)
    clear_product_image_cache()

    return jsonify({
        "message": "Product deleted successfully!"
    }), 200

@app.route("/api/products/<int:product_id>", methods=["PUT"])
def edit_product(product_id):

    if session.get("is_admin") is not True:
        return jsonify({
            "message": "Admin login required!"
        }), 401

    data = request.get_json() or {}

    name = data.get("name")
    price = data.get("price")
    stock = data.get("stock")
    category = data.get("category")
    description = data.get("description", "")

    if not name or price is None or stock is None or not category:
        return jsonify({
            "message": "Required product details are missing!"
        }), 400

    try:
        price = float(price)
        stock = int(stock)

        if price < 0 or stock < 0:
            raise ValueError()

    except (ValueError, TypeError):
        return jsonify({
            "message": "Invalid price or stock!"
        }), 400

    try:
        updated = update_product(
            product_id,
            name,
            price,
            stock,
            category,
            description
        )

        if not updated:
            return jsonify({
                "message": "Product not found!"
            }), 404

        global PRODUCTS_CACHE
        PRODUCTS_CACHE = None

        return jsonify({
            "message": "Product updated successfully!"
        }), 200

    except Exception:
        return jsonify({
            "message": "Product update failed!"
        }), 500

@app.route("/api/orders", methods=["POST"])
def create_order():

    if "customer_id" not in session:
        return jsonify({
            "message": "Please login first!"
        }), 401

    data = request.get_json() or {}

    customer_id = session["customer_id"]
    customer_name = session["customer_name"]

    items = data.get("items")
    order_id = data.get("razorpay_order_id")
    payment_id = data.get("razorpay_payment_id")
    signature = data.get("razorpay_signature")

    if (
        not isinstance(items, list)
        or not items
        or not order_id
        or not payment_id
        or not signature
    ):
        return jsonify({
            "message": "Required payment details are missing!"
        }), 400

    message = order_id + "|" + payment_id

    expected_signature = hmac.new(
        os.getenv("RAZORPAY_KEY_SECRET").encode(),
        message.encode(),
        hashlib.sha256
    ).hexdigest()

    if not hmac.compare_digest(expected_signature, signature):
        return jsonify({
            "message": "Payment verification failed!"
        }), 400

    try:
        payment_details = razorpay_client.payment.fetch(payment_id)

        if payment_details["order_id"] != order_id:
            return jsonify({
                "message": "Payment order mismatch!"
            }), 400

        if payment_details["status"] != "captured":
            return jsonify({
                "message": "Payment is not captured!"
            }), 400

        if payment_details["currency"] != "INR":
            return jsonify({
                "message": "Invalid payment currency!"
            }), 400

        insert_order(
            customer_id,
            customer_name,
            payment_id,
            "Paid",
            items,
            payment_details["amount"]
        )

        return jsonify({
            "message": "Order saved successfully!",
            "payment_status": "Paid"
        }), 201

    except ValueError as e:
        return jsonify({
            "message": str(e)
        }), 400

    except pg8000.dbapi.IntegrityError:
        return jsonify({
            "message": "This payment has already been used!"
        }), 409

    except Exception as e:
        print("Order Save Error:", str(e))
        return jsonify({
            "message": "Unable to save order!"
        }), 500

@app.route("/api/orders", methods=["GET"])
def display_orders():

    if session.get("is_admin") is not True:
        return jsonify({
            "message": "Admin login required!"
        }), 401

    try:
        orders = get_all_orders()

        order_list = []

        for order in orders:
            order_list.append({
                "id": order[0],
                "customer_name": order[1],
                "total": order[2],
                "status": order[3],
                "payment_status": order[4],
                "order_date": order[5]
            })

        return jsonify({
            "message": "Orders loaded successfully!",
            "orders": order_list
        }), 200

    except Exception:
        return jsonify({
            "message": "Unable to load orders!"
        }), 500

@app.route("/api/admin/orders/<int:order_id>", methods=["GET"])
def admin_order_details(order_id):

    if session.get("is_admin") is not True:
        return jsonify({
            "message": "Admin login required!"
        }), 401

    try:
        order, items = get_admin_order_details(order_id)

        if not order:
            return jsonify({
                "message": "Order not found!"
            }), 404

        return jsonify({
            "order": {
                "id": order[0],
                "customer_name": order[1],
                "total": order[2],
                "status": order[3],
                "payment_status": order[4],
                "order_date": order[5],
                "customer_id": order[6],
                "payment_id": order[7]
            },
            "items": [
                {
                    "product_id": item[0],
                    "product_name": item[1],
                    "price": item[2],
                    "quantity": item[3],
                    "subtotal": item[4]
                }
                for item in items
            ]
        }), 200

    except Exception as e:
        return jsonify({
            "message": str(e)
        }), 500

@app.route("/api/my-orders", methods=["GET"])
def get_my_orders():

    if "customer_id" not in session:
        return jsonify({
            "message": "Please login first!"
        }), 401

    customer_id = session["customer_id"]

    try:
        orders = get_customer_orders(customer_id)

        order_list = []

        for order in orders:
            order_list.append({
                "id": order[0],
                "customer_name": order[1],
                "total": order[2],
                "status": order[3],
                "payment_status": order[4],
                "order_date": order[5].isoformat() if order[5] else None
            })

        return jsonify({
            "message": "Customer orders loaded successfully!",
            "orders": order_list
        }), 200

    except Exception as error:
        print("Customer Orders Error:", error)

        return jsonify({
            "message": "Unable to load customer orders!"
        }), 500

@app.route("/api/my-orders/<int:order_id>", methods=["GET"])
def get_my_order_details(order_id):

    if "customer_id" not in session:
        return jsonify({
            "message": "Please login first!"
        }), 401

    try:
        order, items = get_customer_order_details(
            order_id,
            session["customer_id"]
        )

        if not order:
            return jsonify({
                "message": "Order not found!"
            }), 404

        return jsonify({
            "order": {
                "id": order[0],
                "customer_name": order[1],
                "total": float(order[2]),
                "status": order[3],
                "payment_status": order[4],
                "order_date": (
                    order[5].isoformat() if order[5] else None
                )
            },
            "items": [
                {
                    "product_id": item[0],
                    "product_name": item[1],
                    "price": float(item[2]),
                    "quantity": item[3],
                    "subtotal": float(item[4])
                }
                for item in items
            ]
        }), 200

    except Exception as e:
        print("Order Details Error:", str(e))
        return jsonify({
            "message": "Unable to load order details!"
        }), 500

@app.route("/api/orders/<int:order_id>", methods=["PUT"])
def change_order_status(order_id):
    if session.get("is_admin") is not True:
        return jsonify({
            "message": "Admin login required!"
        }), 401

    data = request.get_json()
    new_status = data.get("status")

    if new_status not in ["Pending", "Processing", "Shipped", "Delivered"]:
        return jsonify({
            "message": "Invalid order status!"
        }), 400

    try:
        update_order_status(order_id, new_status)

        return jsonify({
            "message": "Order status updated successfully!"
        }), 200

    except Exception as e:
        return jsonify({
            "message": str(e)
        }), 500

@app.route("/api/admin/orders/<int:order_id>/cancel", methods=["PUT"])
def cancel_admin_order(order_id):

    if session.get("is_admin") is not True:
        return jsonify({
            "message": "Admin login required!"
        }), 401

    try:
        cancel_order_and_restore_stock(order_id)

        global PRODUCTS_CACHE
        PRODUCTS_CACHE = None

        return jsonify({
            "message": "Order cancelled and stock restored successfully!"
        }), 200

    except ValueError as e:
        return jsonify({
            "message": str(e)
        }), 400

    except Exception as e:
        return jsonify({
            "message": "Order cancellation failed!"
        }), 500

@app.route("/api/payment/create-order", methods=["POST"])
def create_payment_order():

    data = request.get_json() or {}
    items = data.get("items")

    if not isinstance(items, list) or not items:
        return jsonify({
            "message": "Cart items are required!"
        }), 400

    try:
        amount, validated_items = validate_cart_items(items)

        payment_order = razorpay_client.order.create({
            "amount": int(round(amount * 100)),
            "currency": "INR",
            "payment_capture": 1
        })

        return jsonify({
            "message": "Payment order created!",
            "order": payment_order,
            "key_id": os.getenv("RAZORPAY_KEY_ID"),
            "total": amount
        }), 201

    except ValueError as e:
        return jsonify({"message": str(e)}), 400

    except Exception as e:
        print("Payment Order Error:", str(e))
        return jsonify({
            "message": "Unable to create payment order!"
        }), 500

@app.route("/api/payment/verify", methods=["POST"])
def verify_payment():
    data = request.get_json()

    order_id = data.get("razorpay_order_id")
    payment_id = data.get("razorpay_payment_id")
    signature = data.get("razorpay_signature")

    if not order_id or not payment_id or not signature:
        return jsonify({
            "message": "Payment details are missing!"
        }), 400

    message = order_id + "|" + payment_id

    expected_signature = hmac.new(
        os.getenv("RAZORPAY_KEY_SECRET").encode(),
        message.encode(),
        hashlib.sha256
    ).hexdigest()

    payment_details = razorpay_client.payment.fetch(payment_id)
    if payment_details["order_id"] != order_id:
        return jsonify({
            "message": "Payment order mismatch!"
        }), 400

    if payment_details["status"] != "captured":
        return jsonify({
            "message": "Payment is not captured!"
        }), 400

    expected_amount = payment_details["amount"]

    if expected_amount != int(float(data.get("total", 0)) * 100):
        return jsonify({
            "message": "Payment amount mismatch!"
        }), 400

    if hmac.compare_digest(expected_signature, signature):
        return jsonify({
            "message": "Payment verified successfully!"
        }), 200

    return jsonify({
        "message": "Payment verification failed!"
    }), 400

@app.route("/api/register", methods=["POST"])
def register():

    data = request.get_json()

    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not name or not email or not password:
        return jsonify({
            "message": "All fields are required!"
        }), 400

    if len(password) < 8:
        return jsonify({
            "message": "Password must be at least 8 characters!"
        }), 400

    import time

    start_time = time.time()
    
    hashed_password = generate_password_hash(password)
    
    print("Password Hash Time:", time.time() - start_time)
    
    db_start = time.time()
    
    try:
        register_customer(name, email, hashed_password)

        print("Database Time:", time.time() - db_start)

    except Exception as error:
        print("Registration Error:", error)

        return jsonify({
            "message": "Registration failed!"
        }), 500

    return jsonify({
        "message": "Registration successful!"
    }), 201

@app.route("/api/admin/login", methods=["POST"])
def admin_login():

    data = request.get_json(silent=True) or {}

    username = data.get("username", "").strip()
    password = data.get("password", "")

    if not username or not password:
        return jsonify({
            "message": "Username and password are required!"
        }), 400

    if not ADMIN_USERNAME or not ADMIN_PASSWORD:
        return jsonify({
            "message": "Admin login is not configured!"
        }), 500

    username_valid = hmac.compare_digest(
        username,
        ADMIN_USERNAME
    )

    password_valid = hmac.compare_digest(
        password,
        ADMIN_PASSWORD
    )

    if not username_valid or not password_valid:
        return jsonify({
            "message": "Invalid admin credentials!"
        }), 401

    session.clear()
    session.permanent = True

    session["is_admin"] = True
    session["admin_username"] = username

    return jsonify({
        "message": "Admin login successful!"
    }), 200

@app.route("/api/admin/me", methods=["GET"])
def admin_me():

    if session.get("is_admin") is not True:
        return jsonify({
            "message": "Admin login required!"
        }), 401

    return jsonify({
        "authenticated": True,
        "username": session.get("admin_username")
    }), 200

@app.route("/api/login", methods=["POST"])
def login():

    data = request.get_json()

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not email or not password:
        return jsonify({
            "message": "Email and password are required!"
        }), 400

    start_time = time.perf_counter()

    customer = get_customer_by_email(email)

    print(
    "LOGIN DATABASE QUERY TIME:",
    time.perf_counter() - start_time
)

    if customer is None:
        return jsonify({
            "message": "Invalid email or password!"
        }), 401

    password_start = time.perf_counter()

    if not check_password_hash(customer[3], password):
        return jsonify({
            "message": "Invalid email or password!"
        }), 401

    print(
    "PASSWORD CHECK TIME:",
    time.perf_counter() - password_start
)
    session.clear()
    session.permanent = True
    session["customer_id"] = customer[0]
    session["customer_name"] = customer[1]
    session["customer_email"] = customer[2]

    return jsonify({
        "message": "Login successful!",
        "customer": {
            "id": customer[0],
            "name": customer[1],
            "email": customer[2]
        }
    }), 200

@app.route("/api/me", methods=["GET"])
def get_logged_in_customer():

    if "customer_id" not in session:
        return jsonify({
            "message": "Please login first!"
        }), 401

    return jsonify({
        "customer": {
            "id": session["customer_id"],
            "name": session["customer_name"],
            "email": session["customer_email"]
        }
    }), 200

# ==========================================
# CUSTOMER WISHLIST APIs
# ==========================================

@app.route("/api/wishlist", methods=["GET"])
def get_wishlist():

    if "customer_id" not in session:
        return jsonify({"message": "Please login first!"}), 401

    try:
        wishlist = get_customer_wishlist(session["customer_id"])

        wishlist_data = [
            {
                "id": item[0],
                "name": item[1],
                "price": item[2],
                "stock": item[3],
                "category": item[4],
                "description": item[5]
            }
            for item in wishlist
        ]

        return jsonify({"wishlist": wishlist_data}), 200

    except Exception as e:
        print("Wishlist Error:", str(e))
        return jsonify({"message": "Unable to load wishlist!"}), 500


@app.route("/api/wishlist", methods=["POST"])
def add_wishlist_item():

    if "customer_id" not in session:
        return jsonify({"message": "Please login first!"}), 401

    data = request.get_json(silent=True) or {}

    try:
        product_id = int(data.get("product_id"))
        if product_id <= 0:
            raise ValueError()
    except (ValueError, TypeError):
        return jsonify({"message": "Invalid product ID!"}), 400

    try:
        add_to_wishlist(session["customer_id"], product_id)

        return jsonify({
            "message": "Product added to wishlist!"
        }), 200

    except Exception as e:
        print("Add Wishlist Error:", str(e))
        return jsonify({
            "message": "Unable to add product. Check whether it exists!"
        }), 400


@app.route("/api/wishlist/<int:product_id>", methods=["DELETE"])
def delete_wishlist_item(product_id):

    if "customer_id" not in session:
        return jsonify({"message": "Please login first!"}), 401

    try:
        removed = remove_from_wishlist(
            session["customer_id"],
            product_id
        )

        if not removed:
            return jsonify({
                "message": "Wishlist item not found!"
            }), 404

        return jsonify({
            "message": "Product removed from wishlist!"
        }), 200

    except Exception as e:
        print("Remove Wishlist Error:", str(e))
        return jsonify({
            "message": "Unable to remove wishlist item!"
        }), 500

@app.route("/api/logout", methods=["POST"])
def logout():

    session.clear()

    return jsonify({
        "message": "Logout successful!"
    }), 200

@app.route("/api/products/<int:product_id>/image", methods=["PUT"])
def change_product_image(product_id):
    if session.get("is_admin") is not True:
        return jsonify({
            "message": "Admin login required!"
        }), 401

    data = request.get_json()
    image = data.get("image")

    if not image:
        return jsonify({"message": "Image is required!"}), 400

    try:
        update_product_image(product_id, image)
        clear_product_image_cache()

        return jsonify({
            "message": "Product image updated successfully!"
        }), 200

    except Exception as e:
        return jsonify({"message": str(e)}), 500

try:
    create_wishlist_table()
    print("Wishlist Database Ready!")
except Exception as e:
    print("Wishlist Database Initialization Error:", str(e))

if __name__ == "__main__":
    app.run(debug=True)