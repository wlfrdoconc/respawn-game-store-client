let cartService;

class ShoppingCartService {

    cart = {
        items: [],
        total: 0
    };

    sessionVersion = 0;
    pending = null;
    renderVersion = 0;
    hasCart = false;

    setCart(data) {
        this.cart = {
            items: Object.values(data.items),
            total: data.total
        };

        this.hasCart = true;
        this.updateCartDisplay();
    }

    resetCart() {
        this.sessionVersion++;
        this.renderVersion++;
        this.pending = null;
        this.hasCart = false;

        this.cart = {
            items: [],
            total: 0
        };

        this.updateCartDisplay();
    }

    getItemCount() {
        return this.cart.items.reduce(
            (total, item) => total + item.quantity, 0
        );
    }

    updateCartDisplay() {
        const cartControl = document.getElementById('cart-items');

        if (cartControl) {
            cartControl.innerText = this.getItemCount();
        }
    }

    showError(message) {
        templateBuilder.append(
            'error',
            { error: message },
            'errors'
        );
    }

    requestCart(method, path = '', data, message) {
        if (!userService.isLoggedIn()) {
            showLoginForm();
            return Promise.resolve();
        }

        if (this.pending) {
            return this.pending;
        }

        const session = this.sessionVersion;
        const headers = userService.getHeaders();

        this.pending = (async () => {
            try {
                const response = await axios({
                    method,
                    url: `${config.baseUrl}/cart${path}`,
                    headers,
                    data
                });

                if (session !== this.sessionVersion) return;

                this.setCart(response.data);

                if (message) {
                    templateBuilder.append(
                        'message',
                        { message },
                        'errors'
                    );
                }
            }
            catch (error) {
                if (session !== this.sessionVersion) return;

                if ([401, 403].includes(error.response?.status)) {
                    userService.logout();
                    showLoginForm();
                    return;
                }

                this.showError(
                    "Unable to complete the cart request. Please try again."
                );

                console.error(error);
            }
            finally {
                if (session === this.sessionVersion) {
                    this.pending = null;
                    await this.renderCart();
                }
            }
        })();

        return this.pending;
    }

    loadCart() {
        return this.requestCart('get');
    }

    addToCart(productId) {
        if (!userService.isLoggedIn()) {
            showLoginForm();
            return;
        }

        if (this.pending) return;

        const item = this.cart.items.find(
            item => item.product.productId === productId
        );

        if (item && item.quantity >= item.product.stock) {
            this.showError("Available stock limit reached.");
            return;
        }

        return this.requestCart(
            'post',
            `/products/${productId}`,
            {},
            "Item added to cart."
        );
    }

    changeQuantity(productId, change) {
        const item = this.cart.items.find(
            item => item.product.productId === productId
        );

        if (!item) return;

        this.updateQuantity(
            productId,
            item.quantity + change
        );
    }

    updateQuantity(productId, quantity) {
        if (this.pending) return;

        const item = this.cart.items.find(
            item => item.product.productId === productId
        );

        if (!item) return;

        if (!Number.isInteger(quantity) || quantity < 1) {
            this.showError("Quantity must be a positive integer.");
            this.renderCart();
            return;
        }

        if (quantity > item.product.stock) {
            this.showError(
                `Only ${item.product.stock} available in stock.`
            );

            this.renderCart();
            return;
        }

        return this.requestCart(
            'put',
            `/products/${productId}`,
            { quantity }
        );
    }

    clearCart() {
        if (this.pending) return;

        return this.requestCart('delete');
    }

    async loadCartPage() {
        if (!userService.isLoggedIn()) {
            showLoginForm();
            return;
        }

        const main = document.getElementById('main');

        main.innerHTML = `
            <div id="cart-page-root">
                Loading cart...
            </div>
        `;

        const root = document.getElementById('cart-page-root');

        await this.loadCart();

        if (root.isConnected) {
            this.renderCart();
        }
    }

    async renderCart() {
        const root = document.getElementById('cart-page-root');

        if (!root) return;

        if (!this.hasCart) {
            root.innerHTML = `
                <p>Unable to load your cart.</p>
                <button class="btn btn-primary"
                        onclick="showCart()">
                    Retry
                </button>
            `;

            return;
        }

        const version = ++this.renderVersion;

        const items = this.cart.items.map(item => ({
            productId: item.product.productId,
            name: item.product.name,
            imageUrl: item.product.imageUrl,
            quantity: item.quantity,
            priceText: Number(item.product.price).toFixed(2),
            lineTotal: Number(item.lineTotal).toFixed(2)
        }));

        const data = {
            items,
            showClearCart: items.length > 0,
            hasItems: items.length > 0,
            isEmpty: items.length === 0,
            itemCount: this.getItemCount(),
            subtotal: Number(this.cart.total).toFixed(2)
        };

        try {
            const response = await axios.get('templates/cart.html');

            if (!root.isConnected ||
                version !== this.renderVersion) return;

            root.innerHTML = Mustache.render(response.data, data);
        }
        catch (error) {
            if (!root.isConnected ||
                version !== this.renderVersion) return;

            this.showError("Unable to display the cart.");
            console.error(error);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    cartService = new ShoppingCartService();

    if (userService.isLoggedIn()) {
        cartService.loadCart();
    }
});