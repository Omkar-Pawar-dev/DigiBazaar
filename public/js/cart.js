async function updateCart(productId, action) {
    try {
        const response = await fetch('/cart/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ productId, action })
        });

        const data = await response.json();

        if (data.success) {
            // Keep a lightweight client-side cart mirror for live re-rendering.
            // This is used by search.js to show +/- controls after filters change.
            if (!Array.isArray(window.__CART_STATE__)) window.__CART_STATE__ = [];
            const cartState = window.__CART_STATE__;
            const pid = String(productId);
            const idx = cartState.findIndex(i => String(i.id) === pid);
            const newQty = Number(data.newQty || 0);
            if (newQty <= 0) {
                if (idx > -1) cartState.splice(idx, 1);
            } else {
                if (idx > -1) cartState[idx].quantity = newQty;
                else cartState.push({ id: productId, quantity: newQty });
            }

            // 1. Trigger the Toast
            const message = action === 'add' ? "🛒 Item added to cart!" : "🗑️ Item removed from cart";
            const type = action === 'add' ? "success" : "dark";
            showToast(data.message || message, type);

            // 2. 🔥 UPDATE THE BUTTON UI (This was missing!)
            // This swaps "Add to Cart" for "+ / -" controls instantly
            updateProductButton(productId, data.newQty);

            // 3. Update all Navbar Badges
            updateNavigationBadges(data.totalCount);

            // 4. Handle Cart Page Refresh
            if (window.location.pathname === '/cart') {
                location.reload();
            }
        }
    } catch (err) {
        showToast("❌ Connection error. Try again.", "danger");
    }
}

function updateNavigationBadges(totalCount) {
    const badgeIds = ['nav-cart-count', 'nav-cart-count-mobile'];
    badgeIds.forEach(id => {
        const badge = document.getElementById(id);
        if (badge) badge.innerText = totalCount;
    });
}

function updateProductButton(productId, newQty) {
    const container = document.getElementById(`btn-container-${productId}`);
    if (!container) return;

    if (newQty > 0) {
        container.innerHTML = renderQuantityControls(productId, newQty);
    } else {
        container.innerHTML = renderAddToCartButton(productId);
    }
}

function renderQuantityControls(productId, qty) {
    return `
        <div class="input-group input-group-sm w-100 shadow-sm">
            <button class="btn btn-outline-secondary px-3" onclick="updateCart(${productId}, 'remove')">-</button>
            <span class="form-control text-center fw-bold flex-grow-1">${qty}</span>
            <button class="btn btn-outline-secondary px-3" onclick="updateCart(${productId}, 'add')">+</button>
        </div>`;
}

function renderAddToCartButton(productId) {
    return `
        <button class="btn btn-outline-dark btn-sm rounded-pill w-100" onclick="updateCart(${productId}, 'add')">
            <i class="bi bi-cart-plus me-1"></i>Add to Cart
        </button>`;
}

window.updateCart = updateCart;