
import pg8000.dbapi
import os
import time
import socket
from dotenv import load_dotenv
from urllib.parse import urlparse, unquote


# ==========================================
# DATABASE CONNECTION
# ==========================================

def connect_db():

    load_dotenv()

    total_start = time.perf_counter()

    database_url = (
        os.getenv("DATABASE_URL_POOLED")
        or os.getenv("DATABASE_URL")
    )

    parsed_url = urlparse(database_url)

    print("Database Host:", parsed_url.hostname)

    # DNS Lookup Timing
    dns_start = time.perf_counter()

    ipv4_address = socket.gethostbyname(parsed_url.hostname)

    print("DNS LOOKUP TIME:", time.perf_counter() - dns_start)

    # Socket Connection Timing
    db_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    db_socket.settimeout(10)

    socket_start = time.perf_counter()

    db_socket.connect((
        ipv4_address,
        parsed_url.port or 5432
    ))

    print("SOCKET TIME:", time.perf_counter() - socket_start)

    db_socket.settimeout(None)

    # PostgreSQL Connection Timing
    postgres_start = time.perf_counter()

    connection = pg8000.dbapi.connect(
        user=unquote(parsed_url.username),
        password=unquote(parsed_url.password),
        host=parsed_url.hostname,
        port=parsed_url.port or 5432,
        database=parsed_url.path.lstrip("/"),
        ssl_context=True,
        sock=db_socket
    )

    print(
        "POSTGRES CONNECT TIME:",
        time.perf_counter() - postgres_start
    )

    print(
        "TOTAL CONNECTION TIME:",
        time.perf_counter() - total_start
    )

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

    connection.commit()
    cursor.close()
    connection.close()

    print("Orders Table Created Successfully!")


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
# ORDER FUNCTIONS
# ==========================================

def insert_order(customer_name, total, payment_id, payment_status):

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute("""
        INSERT INTO orders (
            customer_name,
            total,
            payment_id,
            payment_status
        )
        VALUES (%s, %s, %s, %s)
    """, (customer_name, total, payment_id, payment_status))

    connection.commit()
    cursor.close()
    connection.close()

    print("Order Saved Successfully!")


def get_all_orders():

    connection = connect_db()
    cursor = connection.cursor()

    cursor.execute("SELECT * FROM orders ORDER BY id ASC")
    orders = cursor.fetchall()

    cursor.close()
    connection.close()

    return orders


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
    create_orders_table()
    create_customers_table()

    connection = connect_db()
    cursor = connection.cursor()

    for table in ["products", "orders", "customers"]:

        cursor.execute(f"SELECT COUNT(*) FROM {table}")
        count = cursor.fetchone()[0]

        print(f"{table.capitalize()}: {count}")

    cursor.close()
    connection.close()
