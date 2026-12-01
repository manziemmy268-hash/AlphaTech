document.addEventListener('DOMContentLoaded', () => {
    renderCart();
});

async function renderCart() {
    const container = document.getElementById('cart-items-container');
    container.innerHTML = '<div class="loading-state"><i class="fas fa-spinner fa-spin"></i><p>Loading your cart...</p></div>';

    let cart = [];

    if (!Auth.isLoggedIn()) {
        const guestItems = JSON.parse(localStorage.getItem('alphatech_guest_cart') || '[]');
        if (guestItems.length === 0) {
            showEmptyCart(container);
            return;
        }

        try {
            const fetches = guestItems.map(async (item) => {
                const res = await fetch(`${API_URL}/products/${item.product_id}`);
                if (!res.ok) return null;
                const p = await res.json();
                return {
                    id: p.id,
                    product_id: p.id,
                    name: p.name,
                    price: p.price,
                    image: p.image,
                    quantity: item.quantity,
                    stock: p.stock
                };
            });
            const resolved = await Promise.all(fetches);
            cart = resolved.filter(Boolean);
        } catch (err) {
            console.error('Guest cart load error:', err);
        }
    } else {
        try {
            const res = await fetch(`${API_URL}/cart`, {
                headers: { 'Authorization': `Bearer ${Auth.getToken()}` }
            });
            if (res.status === 401 || res.status === 403) {
                Auth.handleAuthFailure('Session expired. Please log in again.');
                return;
            }
            cart = await readJsonResponse(res, 'Unable to load cart');
        } catch (err) {
            console.error('Cart fetch error:', err);
            container.innerHTML = '<p>Error loading cart. Please try again later.</p>';
            return;
        }
    }

    if (!cart || cart.length === 0) {
        showEmptyCart(container);
        return;
    }

    renderCartItems(container, cart);
}

function showEmptyCart(container) {
    container.innerHTML = `
        <div style="text-align: center; padding: 3rem;">
            <i class="fas fa-shopping-bag" style="font-size: 4rem; color: var(--border-color); margin-bottom: 1.5rem; display: block;"></i>
            <h2>Your bag is empty</h2>
            <p style="color: var(--secondary-color); margin-bottom: 2rem;">Explore our curated selection of flagship smartphones.</p>
            <a href="products.html" class="btn btn-primary"><i class="fas fa-store"></i> Explore Devices</a>
        </div>
    `;
    updateSummary(0);
}

function renderCartItems(container, cart) {
    container.innerHTML = cart.map(item => `
        <div class="cart-item">
            <img src="${getProductImageSrc(item.image)}" alt="${item.name}" loading="lazy" width="80" height="80" onerror="handleProductImageError(this)">
            <div class="cart-item-info">
                <h3>${item.name}</h3>
                <p class="price">$${Number(item.price).toLocaleString()}</p>
                <button class="remove-btn" onclick="removeFromCart(${item.id})">Remove</button>
            </div>
            <div class="quantity-controls">
                <button class="quantity-btn" onclick="updateQuantity(${item.id}, ${item.quantity - 1})">-</button>
                <span>${item.quantity}</span>
                <button class="quantity-btn" onclick="updateQuantity(${item.id}, ${item.quantity + 1})">+</button>
            </div>
            <div style="font-weight: 700; width: 100px; text-align: right;">
                $${(item.price * item.quantity).toLocaleString()}
            </div>
        </div>
    `).join('');

    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    updateSummary(subtotal);
}

async function updateQuantity(id, newQuantity) {
    if (newQuantity <= 0) {
        return removeFromCart(id);
    }

    if (!Auth.isLoggedIn()) {
        const guestItems = JSON.parse(localStorage.getItem('alphatech_guest_cart') || '[]');
        const target = guestItems.find(i => i.product_id === Number(id));
        if (target) {
            target.quantity = newQuantity;
            localStorage.setItem('alphatech_guest_cart', JSON.stringify(guestItems));
        }
        renderCart();
        updateCartCount();
        return;
    }

    try {
        const res = await fetch(`${API_URL}/cart/${id}`, {
            method: 'PUT',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${Auth.getToken()}`
            },
            body: JSON.stringify({ quantity: newQuantity })
        });
        if (res.status === 401 || res.status === 403) {
            Auth.handleAuthFailure('Session expired. Please log in again.');
            return;
        }
        renderCart();
        updateCartCount();
    } catch (err) {
        console.error('Update qty error:', err);
    }
}

async function removeFromCart(id) {
    if (!Auth.isLoggedIn()) {
        let guestItems = JSON.parse(localStorage.getItem('alphatech_guest_cart') || '[]');
        guestItems = guestItems.filter(i => i.product_id !== Number(id));
        localStorage.setItem('alphatech_guest_cart', JSON.stringify(guestItems));
        renderCart();
        updateCartCount();
        return;
    }

    try {
        const res = await fetch(`${API_URL}/cart/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${Auth.getToken()}` }
        });
        if (res.status === 401 || res.status === 403) {
            Auth.handleAuthFailure('Session expired. Please log in again.');
            return;
        }
        renderCart();
        updateCartCount();
    } catch (err) {
        console.error('Remove error:', err);
    }
}

function updateSummary(subtotal) {
    const tax = subtotal * 0.08;
    const total = subtotal + tax;

    document.getElementById('subtotal').textContent = `$${subtotal.toLocaleString()}`;
    document.getElementById('tax').textContent = `$${tax.toLocaleString()}`;
    document.getElementById('total').textContent = `$${total.toLocaleString()}`;

    const checkoutBtn = document.getElementById('checkout-btn');
    if (subtotal > 0) {
        checkoutBtn.removeAttribute('disabled');
    } else {
        checkoutBtn.setAttribute('disabled', 'true');
    }
}
