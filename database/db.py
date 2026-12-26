import pg8000.dbapi
import os
import time
import socket
import threading
from dotenv import load_dotenv
from urllib.parse import urlparse, unquote
from sqlalchemy.pool import QueuePool

# ==========================================
# DATABASE CONNECTION POOL
# ==========================================

_connection_pool = None
_pool_lock = threading.Lock()


def create_db_connection():

    load_dotenv()

    database_url = (
        os.getenv("DATABASE_URL_POOLED")
        or os.getenv("DATABASE_URL")
    )

    if not database_url:
        raise ValueError("Database URL not found!")

    parsed_url = urlparse(database_url)

    print("Database Host:", parsed_url.hostname)

    ipv4_address = socket.gethostbyname(parsed_url.hostname)

    db_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    db_socket.settimeout(10)

    try:
        db_socket.connect((
            ipv4_address,
            parsed_url.port or 5432
        ))

        db_socket.settimeout(None)

        connection = pg8000.dbapi.connect(
            user=unquote(parsed_url.username),
            password=unquote(parsed_url.password),
            host=parsed_url.hostname,
            port=parsed_url.port or 5432,
            database=parsed_url.path.lstrip("/"),
            ssl_context=True,
            sock=db_socket
        )

        return connection

    except Exception:
        db_socket.close()
        raise


def connect_db():

    global _connection_pool

    if _connection_pool is None:

        with _pool_lock:

            if _connection_pool is None:

                _connection_pool = QueuePool(
                    creator=create_db_connection,
                    pool_size=3,
                    max_overflow=2,
                    timeout=30,
                    recycle=300
                )

                print("DATABASE CONNECTION POOL CREATED")

    print("POOL BEFORE CHECKOUT:", _connection_pool.status())

    connection = _connection_pool.connect()

    print("POOL AFTER CHECKOUT:", _connection_pool.status())

    return connection
# ==========================================
# CREATE TABLES
# ==========================================

def create_products_table():

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            price DOUBLE PRECISION NOT NULL,
            stock INTEGER DEFAULT 0,
            category TEXT,
            image TEXT,
            description TEXT DEFAULT ''
        )
    """)

    connection.commit()
    cursor.close()
    connection.close()

    print("Products Table Created Successfully!")


def create_orders_table():

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id SERIAL PRIMARY KEY,
            customer_name TEXT NOT NULL,
            total DOUBLE PRECISION NOT NULL,
            status TEXT DEFAULT 'Pending',
            payment_id TEXT UNIQUE,
            payment_status TEXT DEFAULT 'Pending',
            order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        ALTER TABLE orders
        ADD COLUMN IF NOT EXISTS customer_id INTEGER
        REFERENCES customers(id)
    """)

    connection.commit()
    cursor.close()
    connection.close()

    print("Orders Table Created Successfully!")


def create_order_items_table():

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS order_items (
            id SERIAL PRIMARY KEY,
            order_id INTEGER NOT NULL
                REFERENCES orders(id) ON DELETE CASCADE,
            product_id INTEGER REFERENCES products(id),
            product_name TEXT NOT NULL,
            price DOUBLE PRECISION NOT NULL,
            quantity INTEGER NOT NULL,
            subtotal DOUBLE PRECISION NOT NULL
        )
    """)

    connection.commit()
    cursor.close()
    connection.close()

    print("Order Items Table Created Successfully!")

def create_customers_table():

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS customers (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    connection.commit()
    cursor.close()
    connection.close()

    print("Customers Table Created Successfully!")


# ==========================================
# CUSTOMER FUNCTIONS
# ==========================================

def register_customer(name, email, password):

    start = time.time()

    connection = connect_db()
    print("Connection Time:", time.time() - start)

    cursor = connection.cursor()

    query_start = time.time()

    cursor.execute("""
        INSERT INTO customers (name, email, password)
        VALUES (%s, %s, %s)
    """, (name, email, password))

    print("Insert Time:", time.time() - query_start)

    commit_start = time.time()

    connection.commit()

    print("Commit Time:", time.time() - commit_start)

    cursor.close()
    connection.close()

    print("Customer Registered Successfully!")


def get_customer_by_email(email):

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute("""
        SELECT * FROM customers
        WHERE email = %s
    """, (email,))

    customer = cursor.fetchone()

    cursor.close()
    connection.close()

    return customer

# ==========================================
# CUSTOMER WISHLIST
# ==========================================

def create_wishlist_table():

    connection = connect_db()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS wishlist (
                id SERIAL PRIMARY KEY,
                customer_id INTEGER NOT NULL
                    REFERENCES customers(id) ON DELETE CASCADE,
                product_id INTEGER NOT NULL
                    REFERENCES products(id) ON DELETE CASCADE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(customer_id, product_id)
            )
        """)

        connection.commit()
        print("Wishlist Table Created Successfully!")

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()


def add_to_wishlist(customer_id, product_id):

    connection = connect_db()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            INSERT INTO wishlist (customer_id, product_id)
            VALUES (%s, %s)
            ON CONFLICT (customer_id, product_id) DO NOTHING
        """, (customer_id, product_id))

        connection.commit()
        return True

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()


def get_customer_wishlist(customer_id):

    connection = connect_db()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            SELECT
                p.id, p.name, p.price, p.stock,
                p.category, p.description
            FROM wishlist w
            JOIN products p ON p.id = w.product_id
            WHERE w.customer_id = %s
            ORDER BY w.created_at DESC
        """, (customer_id,))

        return cursor.fetchall()

    finally:
        cursor.close()
        connection.close()


def remove_from_wishlist(customer_id, product_id):

    connection = connect_db()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            DELETE FROM wishlist
            WHERE customer_id = %s AND product_id = %s
        """, (customer_id, product_id))

        connection.commit()
        return cursor.rowcount > 0

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()

def normalize_cart_items(items):

    if not isinstance(items, list) or not items:
        raise ValueError("Cart is empty or invalid!")

    combined_items = {}

    for item in items:

        if not isinstance(item, dict):
            raise ValueError("Invalid cart item!")

        product_id = item.get("id")
        quantity = item.get("quantity")

        if (
            not isinstance(product_id, int)
            or isinstance(product_id, bool)
            or product_id <= 0
            or not isinstance(quantity, int)
            or isinstance(quantity, bool)
            or quantity <= 0
        ):
            raise ValueError("Invalid product or quantity!")

        combined_items[product_id] = (
            combined_items.get(product_id, 0) + quantity
        )

    return sorted(combined_items.items())


def validate_cart_items(items):

    connection = connect_db()
    cursor = connection.cursor()

    try:
        total = 0
        validated_items = []

        combined_items = normalize_cart_items(items)

        for product_id, quantity in combined_items:

            cursor.execute("""
                SELECT id, name, price, stock
                FROM products
                WHERE id = %s
            """, (product_id,))

            product = cursor.fetchone()

            if not product:
                raise ValueError("Product not found!")

            db_id, name, price, stock = product

            if float(price) < 0:
                raise ValueError("Invalid product price!")

            if quantity > stock:
                raise ValueError(f"Insufficient stock for {name}!")

            subtotal = round(float(price) * quantity, 2)
            total += subtotal

            validated_items.append({
                "id": db_id,
                "name": name,
                "price": float(price),
                "quantity": quantity
            })

        return round(total, 2), validated_items

    finally:
        cursor.close()
        connection.close()


def insert_order(
    customer_id,
    customer_name,
    payment_id,
    payment_status,
    items,
    paid_amount_paise
):

    connection = connect_db()
    cursor = connection.cursor()

    try:
        total = 0
        validated_items = []

        combined_items = normalize_cart_items(items)

        # Lock products and verify current stock
        for product_id, quantity in combined_items:

            cursor.execute("""
                SELECT id, name, price, stock
                FROM products
                WHERE id = %s
                FOR UPDATE
            """, (product_id,))

            product = cursor.fetchone()

            if not product:
                raise ValueError("Product not found!")

            db_id, name, price, stock = product

            if float(price) < 0:
                raise ValueError("Invalid product price!")

            if quantity > stock:
                raise ValueError(f"Insufficient stock for {name}!")

            subtotal = round(float(price) * quantity, 2)
            total += subtotal

            validated_items.append(
                (db_id, name, float(price), quantity, subtotal)
            )

        total = round(total, 2)

        if int(round(total * 100)) != int(paid_amount_paise):
            raise ValueError("Payment amount does not match order total!")

        # Save order
        cursor.execute("""
            INSERT INTO orders (
                customer_id,
                customer_name,
                total,
                payment_id,
                payment_status
            )
            VALUES (%s, %s, %s, %s, %s)
            RETURNING id
        """, (
            customer_id,
            customer_name,
            total,
            payment_id,
            payment_status
        ))

        order_id = cursor.fetchone()[0]

        # Save order items and deduct stock
        for product_id, name, price, quantity, subtotal in validated_items:

            cursor.execute("""
                INSERT INTO order_items (
                    order_id,
                    product_id,
                    product_name,
                    price,
                    quantity,
                    subtotal
                )
                VALUES (%s, %s, %s, %s, %s, %s)
            """, (
                order_id,
                product_id,
                name,
                price,
                quantity,
                subtotal
            ))

            cursor.execute("""
                UPDATE products
                SET stock = stock - %s
                WHERE id = %s AND stock >= %s
            """, (quantity, product_id, quantity))

            if cursor.rowcount != 1:
                raise ValueError(
                    f"Stock update failed for {name}!"
                )

        connection.commit()

        print("Order, Items and Stock Updated Successfully!")

        return order_id

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()


def get_all_orders():

    connection = connect_db()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            SELECT
                id,
                customer_name,
                total,
                status,
                payment_status,
                order_date
            FROM orders
            ORDER BY order_date DESC
        """)

        return cursor.fetchall()

    finally:
        cursor.close()
        connection.close()

def get_admin_order_details(order_id):

    connection = connect_db()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            SELECT
                id,
                customer_name,
                total,
                status,
                payment_status,
                order_date,
                customer_id,
                payment_id
            FROM orders
            WHERE id = %s
        """, (order_id,))

        order = cursor.fetchone()

        if not order:
            return None, []

        cursor.execute("""
            SELECT
                product_id,
                product_name,
                price,
                quantity,
                subtotal
            FROM order_items
            WHERE order_id = %s
            ORDER BY id
        """, (order_id,))

        items = cursor.fetchall()

        return order, items

    finally:
        cursor.close()
        connection.close()


def cancel_order_and_restore_stock(order_id):

    connection = connect_db()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            SELECT status, payment_status
            FROM orders
            WHERE id = %s
            FOR UPDATE
        """, (order_id,))

        order = cursor.fetchone()

        if not order:
            raise ValueError("Order not found!")

        current_status, payment_status = order

        if current_status == "Cancelled":
            raise ValueError("Order is already cancelled!")

        if current_status not in ["Pending", "Processing"]:
            raise ValueError(
                "Only Pending or Processing orders can be cancelled!"
            )

        cursor.execute("""
            SELECT product_id, quantity
            FROM order_items
            WHERE order_id = %s
        """, (order_id,))

        items = cursor.fetchall()

        for product_id, quantity in items:

            if product_id is None:
                continue

            cursor.execute("""
                UPDATE products
                SET stock = stock + %s
                WHERE id = %s
            """, (quantity, product_id))

        new_payment_status = (
            "Refund Pending"
            if payment_status == "Paid"
            else payment_status
        )

        cursor.execute("""
            UPDATE orders
            SET status = 'Cancelled',
                payment_status = %s
            WHERE id = %s
        """, (new_payment_status, order_id))

        connection.commit()

        return True

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()

def get_customer_orders(customer_id):

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute("""
        SELECT
            id,
            customer_name,
            total,
            status,
            payment_status,
            order_date
        FROM orders
        WHERE customer_id = %s
        ORDER BY order_date DESC
    """, (customer_id,))

    orders = cursor.fetchall()

    cursor.close()
    connection.close()

    return orders

def get_customer_order_details(order_id, customer_id):

    connection = connect_db()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            SELECT
                id,
                customer_name,
                total,
                status,
                payment_status,
                order_date
            FROM orders
            WHERE id = %s AND customer_id = %s
        """, (order_id, customer_id))

        order = cursor.fetchone()

        if not order:
            return None, []

        cursor.execute("""
            SELECT
                product_id,
                product_name,
                price,
                quantity,
                subtotal
            FROM order_items
            WHERE order_id = %s
            ORDER BY id
        """, (order_id,))

        items = cursor.fetchall()

        return order, items

    finally:
        cursor.close()
        connection.close()
        
# ==========================================
# SAMPLE PRODUCTS
# ==========================================

def insert_sample_products():

    connection = connect_db()
    cursor = connection.cursor()

    products = [
        ("Shirt", 500, 10, "Men", "shirt.jpg"),
        ("Jeans", 1200, 5, "Men", "jeans.jpg"),
        ("T-Shirt", 400, 8, "Men", "tshirt.jpg")
    ]

    cursor.execute("SELECT COUNT(*) FROM products")
    existing_products = cursor.fetchone()[0]

    if existing_products > 0:
        connection.close()
        print("Products Already Exist!")
        return

    cursor.executemany("""
        INSERT INTO products (name, price, stock, category, image)
        VALUES (%s, %s, %s, %s, %s)
    """, products)

    connection.commit()
    cursor.close()
    connection.close()

    print("Sample Products Inserted Successfully!")


def remove_duplicate_products():

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute("""
        DELETE FROM products
        WHERE id NOT IN (
            SELECT MIN(id)
            FROM products
            GROUP BY name, price, stock, category, image
        )
    """)

    connection.commit()
    cursor.close()
    connection.close()

    print("Duplicate Products Removed!")


# ==========================================
# PRODUCT FUNCTIONS
# ==========================================

def get_all_products():

    start = time.perf_counter()

    connection = connect_db()
    print("DB Connection Time:", time.perf_counter() - start)

    query_start = time.perf_counter()

    cursor = connection.cursor()
    cursor.execute("SELECT * FROM products")
    products = cursor.fetchall()

    print("Products Query Time:", time.perf_counter() - query_start)

    cursor.close()
    connection.close()

    return products


def get_products_without_images():

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute("""
        SELECT id, name, price, stock, category, description
        FROM products
    """)

    products = cursor.fetchall()

    cursor.close()
    connection.close()

    return products


def get_product_image(product_id):

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute(
        "SELECT image FROM products WHERE id = %s",
        (product_id,)
    )

    result = cursor.fetchone()

    cursor.close()
    connection.close()

    return result[0] if result else None


def get_all_product_images():

    start = time.perf_counter()

    connection = connect_db()

    print(
        "IMAGE DB CONNECTION:",
        time.perf_counter() - start
    )

    query_start = time.perf_counter()

    cursor = connection.cursor()

    cursor.execute("""
        SELECT id, image
        FROM products
    """)

    images = cursor.fetchall()

    print("TOTAL IMAGES:", len(images))

    print(
        "TOTAL IMAGE DATA SIZE:",
        sum(len(str(image[1])) for image in images) / 1024,
        "KB"
    )

    for product_id, image in images:
        print(
            "PRODUCT IMAGE:",
            product_id,
            len(str(image)) / 1024,
            "KB"
        )

    print(
        "IMAGE QUERY TIME:",
        time.perf_counter() - query_start
    )

    cursor.close()
    connection.close()

    return images


def insert_product(name, price, stock, category, image, description=""):

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute(
        """
        INSERT INTO products (name, price, stock, category, image, description)
        VALUES (%s, %s, %s, %s, %s, %s)
        RETURNING id
        """,
        (name, price, stock, category, image, description)
    )

    product_id = cursor.fetchone()[0]

    connection.commit()
    cursor.close()
    connection.close()

    print("Product Added Successfully!")

    return product_id


def update_product_image(product_id, image):

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute(
        """
        UPDATE products
        SET image = %s
        WHERE id = %s
        """,
        (image, product_id)
    )

    connection.commit()
    cursor.close()
    connection.close()

    print("Product Image Updated Successfully!")

def update_product(product_id, name, price, stock, category, description):

    connection = connect_db()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            UPDATE products
            SET name = %s,
                price = %s,
                stock = %s,
                category = %s,
                description = %s
            WHERE id = %s
        """, (
            name,
            price,
            stock,
            category,
            description,
            product_id
        ))

        updated = cursor.rowcount == 1
        connection.commit()

        return updated

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()
        
def delete_product(product_id):

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute(
        "DELETE FROM products WHERE id = %s",
        (product_id,)
    )

    connection.commit()
    cursor.close()
    connection.close()

    print("Product Deleted Successfully!")


# ==========================================
# UPDATE ORDER STATUS
# ==========================================

def update_order_status(order_id, new_status):

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute(
        "UPDATE orders SET status = %s WHERE id = %s",
        (new_status, order_id)
    )

    connection.commit()

    cursor.close()
    connection.close()

    return True


# ==========================================
# DATABASE TEST
# ==========================================

if __name__ == "__main__":

    create_products_table()
    create_customers_table()
    create_orders_table()
    create_order_items_table()

    connection = connect_db()
    cursor = connection.cursor()

    for table in ["products", "orders", "customers"]:

        cursor.execute(f"SELECT COUNT(*) FROM {table}")
        count = cursor.fetchone()[0]

        print(f"{table.capitalize()}: {count}")

    cursor.close()
    connection.close()
