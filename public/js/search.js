/* Live filtering for category/sort/price/search (no full page refresh).
   Uses the JSON response from GET / when X-Requested-With is XMLHttpRequest. */

(function () {
    const LIMIT = 8; // Keep in sync with productController.js

    let latestRequestId = 0;
    let debounceTimer = null;

    const esc = (s) => String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const formatINR = (value) => {
        const n = Number(value);
        return Number.isFinite(n) ? n.toLocaleString('en-IN') : value;
    };

    const getCartState = () => {
        if (!Array.isArray(window.__CART_STATE__)) window.__CART_STATE__ = [];
        return window.__CART_STATE__;
    };

    const getFiltersFromUI = () => {
        const q = (document.getElementById('search-input')?.value ?? '').trim();
        const filterForm = document.getElementById('filter-form');
        const category = filterForm?.elements?.category?.value ?? '';
        const sort = filterForm?.elements?.sort?.value ?? '';
        const minPrice = filterForm?.elements?.minPrice?.value ?? '';
        const maxPrice = filterForm?.elements?.maxPrice?.value ?? '';

        return { q, category, sort, minPrice, maxPrice };
    };

    const syncHeaderHiddenFields = (filters) => {
        const headerForm = document.getElementById('header-search-form');
        if (!headerForm) return;

        // These hidden inputs are used by the header's normal submit
        // button/Enter key as a "backup reload" path.
        if (headerForm.elements?.category) headerForm.elements.category.value = filters.category || '';
        if (headerForm.elements?.sort) headerForm.elements.sort.value = filters.sort || '';
        if (headerForm.elements?.minPrice) headerForm.elements.minPrice.value = filters.minPrice || '';
        if (headerForm.elements?.maxPrice) headerForm.elements.maxPrice.value = filters.maxPrice || '';
    };

    const buildQueryString = (filters, page) => {
        const params = new URLSearchParams();
        if (filters.q) params.set('q', filters.q);
        if (filters.category) params.set('category', filters.category);
        if (filters.sort) params.set('sort', filters.sort);
        if (filters.minPrice) params.set('minPrice', filters.minPrice);
        if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);
        params.set('page', page);
        return params.toString();
    };

    const renderProductCard = (product) => {
        const cartState = getCartState();
        const cartItem = cartState.find(i => String(i.id) === String(product.id)) || null;
        const qty = cartItem ? Number(cartItem.quantity || 0) : 0;

        const imageUrl = product.image_url || `https://picsum.photos/400?random=${product.id}`;
        const name = esc(product.name);
        const desc = esc(product.description);

        const btnHtml = qty > 0
            ? `
                <div class="input-group input-group-sm w-100">
                    <button class="btn btn-outline-secondary px-3" type="button" aria-label="Decrease quantity"
                        onclick="updateCart(${product.id}, 'remove')">-</button>
                    <span class="form-control text-center fw-bold bg-white">${qty}</span>
                    <button class="btn btn-outline-secondary px-3" type="button" aria-label="Increase quantity"
                        onclick="updateCart(${product.id}, 'add')">+</button>
                </div>`
            : `
                <button class="btn btn-outline-dark btn-sm rounded-pill w-100"
                    onclick="updateCart(${product.id}, 'add')">
                    <i class="bi bi-cart-plus me-1"></i>Add to Cart
                </button>`;

        return `
            <div class="col">
                <div class="card h-100 border-0 shadow-sm product-card">
                    <div class="badge bg-dark text-white position-absolute" style="top: 0.5rem; right: 0.5rem">New</div>
                    <a href="/product/${product.id}" class="text-center bg-white rounded-top d-flex align-items-center justify-content-center p-3"
                        style="height: 200px;">
                        <img src="${imageUrl}"
                            alt="${name}"
                            class="img-fluid"
                            style="max-height: 100%; object-fit: contain;" />
                    </a>
                    <div class="card-body p-4 text-center">
                        <a href="/product/${product.id}" class="text-decoration-none text-dark">
                            <h5 class="fw-bolder mb-2 hover-text-primary text-truncate">${name}</h5>
                        </a>
                        <div class="fs-5 text-primary fw-bold mb-2">₹${formatINR(product.price)}</div>
                        <p class="text-muted small text-truncate-2 mb-0">${desc}</p>
                    </div>
                    <div class="card-footer p-4 pt-0 border-top-0 bg-transparent">
                        <div class="d-grid gap-2">
                            <a href="/cart/checkout?buyNow=${product.id}" class="btn btn-primary btn-sm rounded-pill">
                                <i class="bi bi-lightning-fill me-1"></i>Buy Now
                            </a>
                            <div id="btn-container-${product.id}" class="w-100">${btnHtml}</div>
                        </div>
                    </div>
                </div>
            </div>`;
    };

    const renderPagination = (totalPages, currentPage, filters) => {
        if (!totalPages || totalPages <= 1) return '';

        const delta = 2;
        const left = currentPage - delta;
        const right = currentPage + delta + 1;

        let range = [];
        let rangeWithDots = [];
        let last;

        for (let i = 1; i <= totalPages; i++) {
            if (i === 1 || i === totalPages || (i >= left && i < right)) range.push(i);
        }

        for (let i of range) {
            if (last) {
                if (i - last === 2) rangeWithDots.push(last + 1);
                else if (i - last !== 1) rangeWithDots.push('...');
            }
            rangeWithDots.push(i);
            last = i;
        }

        const makeHref = (pageNum) => {
            const qs = buildQueryString(filters, pageNum);
            return '/?' + qs;
        };

        const prevDisabled = currentPage === 1;
        const nextDisabled = currentPage === totalPages;

        const prevItem = prevDisabled
            ? `<li class="page-item disabled"><span class="page-link px-3">&laquo; Prev</span></li>`
            : `<li class="page-item"><a class="page-link px-3" href="${makeHref(currentPage - 1)}" data-page="${currentPage - 1}">&laquo; Prev</a></li>`;

        const nextItem = nextDisabled
            ? `<li class="page-item disabled"><span class="page-link px-3">Next &raquo;</span></li>`
            : `<li class="page-item"><a class="page-link px-3" href="${makeHref(currentPage + 1)}" data-page="${currentPage + 1}">Next &raquo;</a></li>`;

        const middle = rangeWithDots.map(i => {
            if (i === '...') return `<li class="page-item disabled"><span class="page-link border-0">...</span></li>`;
            const active = i === currentPage ? 'active' : '';
            return `<li class="page-item ${active}"><a class="page-link px-3" href="${makeHref(i)}" data-page="${i}">${i}</a></li>`;
        }).join('');

        return `
            <nav class="my-5 overflow-hidden">
                <ul class="pagination justify-content-center shadow-sm flex-wrap">
                    ${prevItem}
                    ${middle}
                    ${nextItem}
                </ul>
            </nav>`;
    };

    async function loadFilteredProducts(page, { pushUrl } = { pushUrl: false }) {
        const requestId = ++latestRequestId;

        const productGrid = document.getElementById('product-grid');
        const countEl = document.getElementById('product-count');
        const displayTitle = document.getElementById('display-title');
        const statusEl = document.getElementById('search-status');
        const paginationWrap = document.getElementById('pagination-wrap');

        const filters = getFiltersFromUI();
        syncHeaderHiddenFields(filters);

        const qs = buildQueryString(filters, page);
        const url = '/?' + qs;

        if (statusEl) statusEl.textContent = 'Loading...';

        if (pushUrl) history.replaceState({}, '', url);

        try {
            const resp = await fetch(url, {
                method: 'GET',
                headers: { 'X-Requested-With': 'XMLHttpRequest' }
            });

            if (!resp.ok) throw new Error('Request failed: ' + resp.status);
            const data = await resp.json();
            if (requestId !== latestRequestId) return; // Drop stale responses

            const products = Array.isArray(data.products) ? data.products : [];
            const total = Number(data.total || 0);

            if (displayTitle) {
                displayTitle.textContent = filters.category ? filters.category : 'Featured Products';
            }

            if (countEl) countEl.textContent = products.length;

            if (!products.length) {
                productGrid.innerHTML = `
                    <div class="col-12 text-center py-5">
                        <i class="bi bi-search display-1 text-muted"></i>
                        <h4 class="mt-3 text-muted">No matches found for your criteria.</h4>
                    </div>`;
            } else {
                productGrid.innerHTML = products.map(renderProductCard).join('');
            }

            const totalPages = Math.max(1, Math.ceil(total / LIMIT));
            paginationWrap.innerHTML = renderPagination(totalPages, page, filters);

            if (statusEl) statusEl.textContent = '';
        } catch (e) {
            if (statusEl) statusEl.textContent = 'Failed to load results.';
            // Keep the previous grid instead of crashing the UI
            // eslint-disable-next-line no-console
            console.error(e);
        }
    }

    function scheduleLoad(page = 1, opts) {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => loadFilteredProducts(page, opts), 250);
    }

    function resetSearch() {
        const qInput = document.getElementById('search-input');
        if (qInput) qInput.value = '';

        const filterForm = document.getElementById('filter-form');
        if (filterForm?.elements?.category) filterForm.elements.category.value = '';
        if (filterForm?.elements?.sort) filterForm.elements.sort.value = '';
        if (filterForm?.elements?.minPrice) filterForm.elements.minPrice.value = '';
        if (filterForm?.elements?.maxPrice) filterForm.elements.maxPrice.value = '';

        if (document.getElementById('search-status')) document.getElementById('search-status').textContent = '';
        loadFilteredProducts(1, { pushUrl: true });
    }

    // Expose for inline onclick in EJS
    window.resetSearch = resetSearch;

    document.addEventListener('DOMContentLoaded', () => {
        const headerSearchForm = document.getElementById('header-search-form');
        const filterForm = document.getElementById('filter-form');

        // Backup: if live filtering is slow/failing, user can hit Enter in the
        // header search box and the form will do a normal full-page reload.

        const categorySelect = filterForm?.elements?.category;
        const sortSelect = filterForm?.elements?.sort;
        const minPriceInput = filterForm?.elements?.minPrice;
        const maxPriceInput = filterForm?.elements?.maxPrice;
        const qInput = document.getElementById('search-input');

        if (categorySelect) categorySelect.addEventListener('change', () => scheduleLoad(1, { pushUrl: true }));
        if (sortSelect) sortSelect.addEventListener('change', () => scheduleLoad(1, { pushUrl: true }));
        if (minPriceInput) minPriceInput.addEventListener('input', () => scheduleLoad(1, { pushUrl: false }));
        if (maxPriceInput) maxPriceInput.addEventListener('input', () => scheduleLoad(1, { pushUrl: false }));
        if (qInput) qInput.addEventListener('input', () => scheduleLoad(1, { pushUrl: false }));

        const paginationWrap = document.getElementById('pagination-wrap');
        if (paginationWrap) {
            paginationWrap.addEventListener('click', (e) => {
                const a = e.target.closest('a[data-page]');
                if (!a) return;
                e.preventDefault();
                const page = parseInt(a.dataset.page, 10);
                if (Number.isFinite(page)) loadFilteredProducts(page, { pushUrl: true });
            });
        }
    });
})();