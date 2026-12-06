import sqlite3

def connect_db():
    connection = sqlite3.connect("database/kkclothes.db")

    return connection

def create_products_table():

    connection = connect_db()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            price REAL NOT NULL,
            stock INTEGER DEFAULT 0,
            category TEXT,
            image TEXT
        )
    """)

    columns = connection.execute(
        "PRAGMA table_info(products)"
    ).fetchall()

    column_names = [column[1] for column in columns]

    if "description" not in column_names:
        connection.execute("""
            ALTER TABLE products
            ADD COLUMN description TEXT DEFAULT ''
        """)

    connection.commit()
    connection.close()

def create_orders_table():

    connection = connect_db()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            customer_name TEXT NOT NULL,
            total REAL NOT NULL,
            status TEXT DEFAULT 'Pending',
            payment_id TEXT,
            payment_status TEXT DEFAULT 'Pending',
            order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    columns = [
        row[1]
        for row in connection.execute("PRAGMA table_info(orders)").fetchall()
    ]

    if "payment_id" not in columns:
        connection.execute("ALTER TABLE orders ADD COLUMN payment_id TEXT")

    if "payment_status" not in columns:
        connection.execute(
            "ALTER TABLE orders ADD COLUMN payment_status TEXT DEFAULT 'Pending'"
        )

    connection.execute("""
    CREATE UNIQUE INDEX IF NOT EXISTS
    idx_orders_payment_id
    ON orders(payment_id)
    """)

    connection.commit()
    connection.close()

    print("Orders Table Created Successfully!")

def create_customers_table():

    connection = connect_db()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS customers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    connection.commit()
    connection.close()

    print("Customers Table Created Successfully!")

def register_customer(name, email, password):

    connection = connect_db()

    connection.execute("""
        INSERT INTO customers (name, email, password)
        VALUES (?, ?, ?)
    """, (name, email, password))

    connection.commit()
    connection.close()

    print("Customer Registered Successfully!")

def get_customer_by_email(email):

    connection = connect_db()

    customer = connection.execute("""
        SELECT * FROM customers
        WHERE email = ?
    """, (email,)).fetchone()

    connection.close()

    return customer

def insert_order(customer_name, total, payment_id, payment_status):

    connection = connect_db()

    connection.execute("""
        INSERT INTO orders (
            customer_name,
            total,
            payment_id,
            payment_status
        )
        VALUES (?, ?, ?, ?)
    """, (customer_name, total, payment_id, payment_status))

    connection.commit()
    connection.close()

    print("Order Saved Successfully!")

def get_all_orders():

    connection = connect_db()

    orders = connection.execute(
        "SELECT * FROM orders"
    ).fetchall()

    connection.close()

    return orders

def insert_sample_products():

    connection = connect_db()

    products = [
        ("Shirt", 500, 10, "Men", "shirt.jpg"),
        ("Jeans", 1200, 5, "Men", "jeans.jpg"),
        ("T-Shirt", 400, 8, "Men", "tshirt.jpg")
    ]

    existing_products = connection.execute(
        "SELECT COUNT(*) FROM products"
    ).fetchone()[0]

    if existing_products > 0:
        connection.close()
        print("Products Already Exist!")
        return

    connection.executemany("""
        INSERT INTO products (name, price, stock, category, image)
        VALUES (?, ?, ?, ?, ?)
    """, products)

    connection.commit()
    connection.close()

    print("Sample Products Inserted Successfully!")

def remove_duplicate_products():

    connection = connect_db()

    connection.execute("""
        DELETE FROM products
        WHERE id NOT IN (
            SELECT MIN(id)
            FROM products
            GROUP BY name, price, stock, category, image
        )
    """)

    connection.commit()
    connection.close()

    print("Duplicate Products Removed!")


def get_all_products():

    connection = connect_db()

    products = connection.execute(
        "SELECT * FROM products"
    ).fetchall()

    connection.close()

    return products

def insert_product(name, price, stock, category, image, description=""):

    connection = connect_db()

    cursor = connection.execute(
        """
        INSERT INTO products (name, price, stock, category, image, description)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (name, price, stock, category, image, description)
    )

    product_id = cursor.lastrowid

    connection.commit()
    connection.close()

    print("Product Added Successfully!")

    return product_id

def delete_product(product_id):

    connection = connect_db()

    connection.execute(
        "DELETE FROM products WHERE id = ?",
        (product_id,)
    )

    connection.commit()
    connection.close()

    print("Product Deleted Successfully!")

if __name__ == "__main__":

    create_products_table()
    create_orders_table()
    create_customers_table()
    orders = get_all_orders()

    for order in orders:
        print(order)