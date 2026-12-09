import sqlite3
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database.db import connect_db


def migrate_data():

    # 1. Connect to old SQLite database
    sqlite_connection = sqlite3.connect("database/kkclothes.db")
    sqlite_cursor = sqlite_connection.cursor()

    # 2. Read Products
    sqlite_cursor.execute("SELECT * FROM products")
    products = sqlite_cursor.fetchall()
    print("Products Found:", len(products))

    # 3. Read Orders
    sqlite_cursor.execute("SELECT * FROM orders")
    orders = sqlite_cursor.fetchall()
    print("Orders Found:", len(orders))

    # 4. Read Customers
    sqlite_cursor.execute("SELECT * FROM customers")
    customers = sqlite_cursor.fetchall()
    print("Customers Found:", len(customers))

    # 5. Connect to Neon PostgreSQL
    neon_connection = connect_db()
    neon_cursor = neon_connection.cursor()

    try:

        # 6. Check whether Neon tables are empty
        for table in ["products", "orders", "customers"]:
            neon_cursor.execute(f"SELECT COUNT(*) FROM {table}")
            count = neon_cursor.fetchone()[0]

            if count > 0:
                raise Exception(
                    f"Neon {table} table is not empty. Migration stopped!"
                )

        # 7. Migrate Products
        for product in products:
            neon_cursor.execute("""
                INSERT INTO products
                (id, name, price, stock, category, image, description)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
            """, product)
        # 8. Migrate Orders
        for order in orders:
            neon_cursor.execute("""
            INSERT INTO orders
            (id, customer_name, total, status,
            order_date, payment_id, payment_status)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """, order)


        # 9. Migrate Customers
        for customer in customers:
            neon_cursor.execute("""
                INSERT INTO customers
                (id, name, email, password, created_at)
                VALUES (%s, %s, %s, %s, %s)
            """, customer)

        # 10. Update ID sequences
        for table in ["products", "orders", "customers"]:
            neon_cursor.execute(f"""
                SELECT setval(
                    pg_get_serial_sequence('{table}', 'id'),
                    COALESCE((SELECT MAX(id) FROM {table}), 1),
                    EXISTS(SELECT 1 FROM {table})
                )
            """)

        # 11. Save migration
        neon_connection.commit()

        print("\nMigration Successful!")
        print("Products Migrated:", len(products))
        print("Orders Migrated:", len(orders))
        print("Customers Migrated:", len(customers))

    except Exception as error:
        neon_connection.rollback()
        print("\nMigration Failed:", error)

    finally:
        neon_cursor.close()
        neon_connection.close()
        sqlite_cursor.close()
        sqlite_connection.close()


if __name__ == "__main__":
    migrate_data()
