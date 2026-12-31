let cartService;

class ShoppingCartService {

    cart = {
        items: [],
        total: 0
    };

    // Goes up whenever the cart belongs to someone new, so late answers for the
    // previous person are thrown away.
    sessionVersion = 0;
    pending = null;

    // The last item taken out, for Undo.
    removed = null;

    setCart(data) {
        this.cart = {
            items: Object.values(data.items),
            total: data.total
        };

        this.updateCartDisplay();
    }

    resetCart() {
        this.sessionVersion++;
        this.pending = null;
        this.removed = null;

        this.cart = {
            items: [],
            total: 0
        };

        this.updateCartDisplay();
        renderCart();
    }

    getItemCount() {
        return this.cart.items.reduce(
            (total, item) => total + item.quantity, 0
        );
    }

    getItem(productId) {
        return this.cart.items.find(
            item => item.product.productId === productId
        );
    }

    getQuantity(productId) {
        return this.getItem(productId)?.quantity || 0;
    }

    updateCartDisplay() {
        const cartControl = document.getElementById('cart-items');

        if (cartControl) {
            cartControl.innerText = this.getItemCount();
        }

        updateBuyControls();
        updateProductBuy();
    }

    showError(message, product) {
        showToast({ title: message, bad: true, ...product });
    }

    // Sends one or more cart requests, one after the other.
    requestCart(requests, onSuccess) {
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
                for (const { method, path = '', data } of requests) {
                    const response = await axios({
                        method,
                        url: `${config.baseUrl}/cart${path}`,
                        headers,
                        data
                    });

                    if (session !== this.sessionVersion) return;

                    this.setCart(response.data);
                }

                onSuccess?.();
            }
            catch (error) {
                if (session !== this.sessionVersion) return;

                if (isSignedOutError(error)) {
                    userService.expireSession();
                    return;
                }

                this.showError("Your cart didn’t update. Please try again.");
                console.error(error);

                // Something isn't in the cart any more, so ours is out of date.
                if (error.response?.status === 404) await this.refreshCart();
            }
            finally {
                if (session === this.sessionVersion) {
                    this.pending = null;
                    await renderCart();
                }
            }
        })();

        return this.pending;
    }

    // Gets the latest cart as part of something else. True if it worked.
    async refreshCart() {
        const session = this.sessionVersion;

        try {
            const response = await axios.get(
                `${config.baseUrl}/cart`,
                { headers: userService.getHeaders(), timeout: 15000 }
            );

            if (session !== this.sessionVersion) return false;

            this.setCart(response.data);
            return true;
        }
        catch (error) {
            if (session !== this.sessionVersion) return false;

            if (isSignedOutError(error)) userService.expireSession();
            else console.error(error);

            return false;
        }
    }

    loadCart() {
        return this.requestCart([{ method: 'get' }]);
    }

    async addToCart(productId, quantity = 1) {
        if (this.pending) return;

        const item = this.getItem(productId);
        const have = item?.quantity || 0;

        const product = item?.product || productService.store?.products
            .find(product => product.productId === productId);

        const room = product ? Number(product.stock) - have : quantity;
        const adding = Math.min(quantity, room);

        if (adding <= 0) {
            const { name, img } = await this.describe(productId);

            this.showError(
                have > 1 ? `That’s all ${have} we have`
                    : have === 1 ? "That’s the only one we have"
                        : "That one is out of stock",
                { name, img }
            );
            return;
        }

        const path = `/products/${productId}`;

        // Adding is one at a time in the API. Setting a quantity only works
        // once the product is in the cart.
        const requests = [];

        if (have === 0 || adding === 1) {
            requests.push({ method: 'post', path, data: {} });
        }

        if (adding > 1) {
            requests.push({
                method: 'put', path, data: { quantity: have + adding }
            });
        }

        return this.requestCart(requests, () => this.confirmAdded(
            productId,
            adding < quantity
                ? `Added ${adding}. That’s all we have.`
                : "Good pick."
        ));
    }

    // Name and picture of a product, from the store or from the cart.
    async describe(productId, inCart = this.getItem(productId)?.product) {
        return productService.store?.products
            .find(product => product.productId === productId) ||
            (await productService.describe([inCart]))[0];
    }

    // Toast, "Added" on the button and a pop on the cart count.
    async confirmAdded(productId, title) {
        if (!this.getItem(productId)) return;

        markAdded(productId);
        popCartCount();

        const { name, img } = await this.describe(productId);

        showToast({
            title, img, name: `${name} is in your cart.`, viewCart: true
        });
    }

    changeQuantity(productId, change) {
        const item = this.getItem(productId);

        if (item) this.updateQuantity(productId, item.quantity + change);
    }

    updateQuantity(productId, quantity) {
        if (this.pending) return;

        const item = this.getItem(productId);

        if (!item || !Number.isInteger(quantity) || quantity < 1) return;

        // Going down is always fine, even if it's still more than we have.
        if (quantity > item.product.stock && quantity > item.quantity) {
            this.showError(`We only have ${item.product.stock}`);
            return;
        }

        return this.requestCart([{
            method: 'put',
            path: `/products/${productId}`,
            data: { quantity }
        }]);
    }

    removeItem(productId) {
        if (this.pending) return;

        const item = this.getItem(productId);

        if (!item) return;

        const { product, quantity } = item;

        return this.requestCart(
            [{ method: 'delete', path: `/products/${productId}` }],
            async () => {
                const removed = this.removed = { productId, quantity };
                const { name, img } = await this.describe(productId, product);

                if (removed !== this.removed) return;

                showToast({ title: "Removed", name, img, undo: true });
            }
        );
    }

    // Puts the last removed item back, with the quantity it had.
    async undoRemove() {
        await this.pending;

        if (!this.removed) return;

        const { productId, quantity } = this.removed;
        const path = `/products/${productId}`;

        this.removed = null;

        // It may have been added again since, so only fill the gap.
        const have = this.getQuantity(productId);
        const requests = [];

        if (have === 0) requests.push({ method: 'post', path, data: {} });

        if (quantity > Math.max(have, 1)) {
            requests.push({ method: 'put', path, data: { quantity } });
        }

        if (requests.length > 0) return this.requestCart(requests);
    }

    clearCart() {
        if (this.pending) return;

        return this.requestCart([{ method: 'delete' }]);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    cartService = new ShoppingCartService();

    if (userService.isLoggedIn()) {
        cartService.loadCart();
    }
});
