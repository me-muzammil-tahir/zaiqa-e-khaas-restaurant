# ============================================================
#  Zaiqa-e-Khaas Restaurant - Flask Backend
#  app.py - Main application file (all backend logic here)
# ============================================================

from flask import Flask, render_template, request, redirect, url_for, session, jsonify, flash
import sqlite3
import os
import json

# Initialize Flask app
app = Flask(__name__)

# Secret key for session management (change this in production!)
app.secret_key = 'zaiqa_secret_key_2024'

# Custom Jinja2 filter: parse JSON strings in templates
# Used in admin.html to display order items
app.jinja_env.filters['fromjson'] = json.loads

# Database file path
DB_PATH = 'restaurant.db'

# Admin credentials (hardcoded as per requirements)
ADMIN_EMAIL = 'resturantadmin@gmail.com'
ADMIN_PASSWORD = 'Pak12kha'


# ============================================================
#  DATABASE SETUP
# ============================================================

def get_db():
    """Get a database connection."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # Rows behave like dictionaries
    return conn


def init_db():
    """Create tables if they don't exist and add default menu items."""
    conn = get_db()
    cursor = conn.cursor()

    # Create products table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            price REAL NOT NULL,
            description TEXT,
            image TEXT,
            category TEXT DEFAULT 'Main Course',
            available INTEGER DEFAULT 1
        )
    ''')

    # Create orders table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            customer_name TEXT NOT NULL,
            customer_email TEXT NOT NULL,
            customer_phone TEXT NOT NULL,
            customer_address TEXT NOT NULL,
            items TEXT NOT NULL,
            total_amount REAL NOT NULL,
            status TEXT DEFAULT 'Pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # Insert default menu items only if table is empty
    cursor.execute('SELECT COUNT(*) FROM products')
    count = cursor.fetchone()[0]

    if count == 0:
        default_items = [
            ('Chicken Biryani', 450, 'Makhsoos masalon se banai gayi dum biryani, jo dil ko khush kar de.', 'biryani.jpg', 'Main Course'),
            ('Chicken Karahi', 850, 'Taza masalon aur tamatar ki chatpati karahi, ghar jaisa maza.', 'karahi.jpg', 'Main Course'),
            ('Haleem', 350, 'Ghanton ki mehnat se tayyar, gehu aur gosht ka lajawab mix.', 'haleem.jpg', 'Main Course'),
            ('Nihari', 400, 'Subah ki special dish, naan ke sath khao aur maza lo.', 'nihari.jpg', 'Main Course'),
            ('Seekh Kebab (6 pcs)', 350, 'Angeethi pe seke huye kebab, imli chutney ke sath.', 'seekh-kebab.jpg', 'Starter'),
            ('Naan', 50, 'Tandoor mein seki hui narm aur phuli phuli naan.', 'naan.jpg', 'Bread'),
            ('Kheer', 180, 'Doodh aur chawal se bani meethi kheer, elaichi ki khushbu ke sath.', 'kheer.jpg', 'Dessert'),
            ('Gulab Jamun (4 pcs)', 200, 'Sheera mein bhuye huye naram gulab jamun, behtareen meetha.', 'gulab-jamun.jpg', 'Dessert'),
            ('Lassi (Sweet)', 150, 'Dahi se bani thand meethi lassi, garmi ki dawa.', 'lassi.jpg', 'Drinks'),
        ]
        cursor.executemany(
            'INSERT INTO products (name, price, description, image, category) VALUES (?, ?, ?, ?, ?)',
            default_items
        )

    conn.commit()
    conn.close()


# ============================================================
#  PUBLIC ROUTES
# ============================================================

@app.route('/')
def index():
    """Home page - show featured items."""
    conn = get_db()
    # Get 3 featured items for the home page
    featured = conn.execute(
        'SELECT * FROM products WHERE available=1 ORDER BY id LIMIT 3'
    ).fetchall()
    conn.close()
    return render_template('index.html', featured=featured)


@app.route('/menu')
def menu():
    """Menu page - show all available items grouped by category."""
    conn = get_db()
    products = conn.execute(
        'SELECT * FROM products WHERE available=1 ORDER BY category, name'
    ).fetchall()
    conn.close()

    # Group products by category
    categories = {}
    for product in products:
        cat = product['category']
        if cat not in categories:
            categories[cat] = []
        categories[cat].append(product)

    return render_template('menu.html', categories=categories)


@app.route('/about')
def about():
    """About page."""
    return render_template('about.html')


@app.route('/contact')
def contact():
    """Contact page."""
    return render_template('contact.html')


@app.route('/cart')
def cart():
    """Cart page - reads cart from session."""
    cart_items = session.get('cart', [])

    # Enrich cart items with current product data from DB
    if cart_items:
        conn = get_db()
        enriched = []
        for item in cart_items:
            product = conn.execute(
                'SELECT * FROM products WHERE id=?', (item['id'],)
            ).fetchone()
            if product:
                enriched.append({
                    'id': product['id'],
                    'name': product['name'],
                    'price': product['price'],
                    'image': product['image'],
                    'quantity': item.get('quantity', 1)
                })
        conn.close()
        cart_items = enriched

    # Calculate total
    total = sum(i['price'] * i['quantity'] for i in cart_items)
    return render_template('cart.html', cart_items=cart_items, total=total)


# ============================================================
#  CART API ROUTES (called by JavaScript)
# ============================================================

@app.route('/api/cart/add', methods=['POST'])
def add_to_cart():
    """Add an item to the cart (stored in Flask session)."""
    data = request.get_json()
    product_id = int(data.get('id'))
    quantity = int(data.get('quantity', 1))

    # Initialize cart if it doesn't exist
    if 'cart' not in session:
        session['cart'] = []

    cart = session['cart']

    # Check if item already in cart - increase quantity
    for item in cart:
        if item['id'] == product_id:
            item['quantity'] += quantity
            session.modified = True
            return jsonify({'success': True, 'message': 'Quantity updated', 'cart_count': sum(i['quantity'] for i in cart)})

    # New item - add to cart
    cart.append({'id': product_id, 'quantity': quantity})
    session.modified = True

    cart_count = sum(i['quantity'] for i in cart)
    return jsonify({'success': True, 'message': 'Item added to cart!', 'cart_count': cart_count})


@app.route('/api/cart/remove', methods=['POST'])
def remove_from_cart():
    """Remove an item from the cart."""
    data = request.get_json()
    product_id = int(data.get('id'))

    cart = session.get('cart', [])
    session['cart'] = [i for i in cart if i['id'] != product_id]
    session.modified = True

    return jsonify({'success': True, 'message': 'Item removed'})


@app.route('/api/cart/count')
def cart_count():
    """Return the current cart item count."""
    cart = session.get('cart', [])
    count = sum(i['quantity'] for i in cart)
    return jsonify({'count': count})


# ============================================================
#  ORDER ROUTE
# ============================================================

@app.route('/place_order', methods=['POST'])
def place_order():
    """Place an order - save to database and clear cart."""
    name = request.form.get('name', '').strip()
    email = request.form.get('email', '').strip()
    phone = request.form.get('phone', '').strip()
    address = request.form.get('address', '').strip()

    # Validation
    if not all([name, email, phone, address]):
        flash('Please fill in all fields!', 'error')
        return redirect(url_for('cart'))

    cart = session.get('cart', [])
    if not cart:
        flash('Your cart is empty!', 'error')
        return redirect(url_for('cart'))

    # Get product details for each cart item
    conn = get_db()
    order_items = []
    total = 0

    for item in cart:
        product = conn.execute(
            'SELECT * FROM products WHERE id=?', (item['id'],)
        ).fetchone()
        if product:
            subtotal = product['price'] * item['quantity']
            total += subtotal
            order_items.append({
                'id': product['id'],
                'name': product['name'],
                'price': product['price'],
                'quantity': item['quantity'],
                'subtotal': subtotal
            })

    # Save order to database
    conn.execute('''
        INSERT INTO orders (customer_name, customer_email, customer_phone, customer_address, items, total_amount)
        VALUES (?, ?, ?, ?, ?, ?)
    ''', (name, email, phone, address, json.dumps(order_items), total))

    conn.commit()
    conn.close()

    # Clear the cart after placing order
    session['cart'] = []
    session.modified = True

    flash(f'Order placed successfully! Thank you, {name}! We will contact you soon.', 'success')
    return redirect(url_for('index'))


# ============================================================
#  ADMIN ROUTES
# ============================================================

@app.route('/login', methods=['GET', 'POST'])
def login():
    """Admin login page."""
    if request.method == 'POST':
        email = request.form.get('email', '')
        password = request.form.get('password', '')

        if email == ADMIN_EMAIL and password == ADMIN_PASSWORD:
            session['admin_logged_in'] = True
            return redirect(url_for('admin'))
        else:
            flash('Invalid email or password!', 'error')

    return render_template('login.html')


@app.route('/logout')
def logout():
    """Log out the admin."""
    session.pop('admin_logged_in', None)
    return redirect(url_for('login'))


@app.route('/admin')
def admin():
    """Admin dashboard - requires login."""
    if not session.get('admin_logged_in'):
        return redirect(url_for('login'))

    conn = get_db()

    # Get all products
    products = conn.execute('SELECT * FROM products ORDER BY category, name').fetchall()

    # Get all orders
    orders = conn.execute('SELECT * FROM orders ORDER BY created_at DESC').fetchall()

    # Calculate stats
    total_orders = len(orders)
    total_revenue = sum(o['total_amount'] for o in orders)

    # Total items sold
    total_sold = 0
    for order in orders:
        items = json.loads(order['items'])
        total_sold += sum(i['quantity'] for i in items)

    conn.close()

    return render_template('admin.html',
        products=products,
        orders=orders,
        total_orders=total_orders,
        total_revenue=total_revenue,
        total_sold=total_sold
    )


@app.route('/admin/add_product', methods=['POST'])
def add_product():
    """Add a new product."""
    if not session.get('admin_logged_in'):
        return redirect(url_for('login'))

    name = request.form.get('name', '').strip()
    price = request.form.get('price', 0)
    description = request.form.get('description', '').strip()
    image = request.form.get('image', '').strip()
    category = request.form.get('category', 'Main Course').strip()

    if not name or not price:
        flash('Name and Price are required!', 'error')
        return redirect(url_for('admin'))

    conn = get_db()
    conn.execute(
        'INSERT INTO products (name, price, description, image, category) VALUES (?, ?, ?, ?, ?)',
        (name, float(price), description, image, category)
    )
    conn.commit()
    conn.close()

    flash(f'Product "{name}" added successfully!', 'success')
    return redirect(url_for('admin'))


@app.route('/admin/edit_product/<int:product_id>', methods=['POST'])
def edit_product(product_id):
    """Edit an existing product."""
    if not session.get('admin_logged_in'):
        return redirect(url_for('login'))

    name = request.form.get('name', '').strip()
    price = request.form.get('price', 0)
    description = request.form.get('description', '').strip()
    image = request.form.get('image', '').strip()
    category = request.form.get('category', 'Main Course').strip()
    available = 1 if request.form.get('available') else 0

    conn = get_db()
    conn.execute('''
        UPDATE products
        SET name=?, price=?, description=?, image=?, category=?, available=?
        WHERE id=?
    ''', (name, float(price), description, image, category, available, product_id))
    conn.commit()
    conn.close()

    flash(f'Product updated successfully!', 'success')
    return redirect(url_for('admin'))


@app.route('/admin/delete_product/<int:product_id>', methods=['POST'])
def delete_product(product_id):
    """Delete a product."""
    if not session.get('admin_logged_in'):
        return redirect(url_for('login'))

    conn = get_db()
    conn.execute('DELETE FROM products WHERE id=?', (product_id,))
    conn.commit()
    conn.close()

    flash('Product deleted successfully!', 'success')
    return redirect(url_for('admin'))


@app.route('/admin/update_order_status/<int:order_id>', methods=['POST'])
def update_order_status(order_id):
    """Update order status."""
    if not session.get('admin_logged_in'):
        return redirect(url_for('login'))

    status = request.form.get('status', 'Pending')
    conn = get_db()
    conn.execute('UPDATE orders SET status=? WHERE id=?', (status, order_id))
    conn.commit()
    conn.close()

    return jsonify({'success': True})


# ============================================================
#  RUN THE APP
# ============================================================

if __name__ == '__main__':
    # Create the database and tables on startup
    init_db()
    print("✅ Database initialized successfully!")
    print("🚀 Starting Zaiqa-e-Khaas Restaurant Server...")
    print("🌐 Visit: http://127.0.0.1:5000")
    print("🔐 Admin: http://127.0.0.1:5000/login")
    app.run(debug=True)
