// The signed-in shopper's past orders, newest first.

async function drawOrders() {
    const root = startPage('orders-page', "Your orders");

    root.className = 'page page--form';

    if (!userService.isLoggedIn()) {
        return showMessage(root, {
            level: 1,
            knight: "account",
            title: "Sign in to see your orders.",
            text: "Everything you’ve ordered is saved to your account.",
            actions: [
                { label: "Sign in", action: "showLoginForm()" },
                { label: "Create account", action: "showRegisterForm()", outline: true }
            ]
        });
    }

    const session = cartService.sessionVersion;

    const isCurrent = () =>
        root.isConnected && session === cartService.sessionVersion;

    const timer = showLoadingSoon(
        root, '<p class="loading-text" role="status">Getting your orders…</p>'
    );

    try {
        const response = await axios.get(`${config.baseUrl}/orders`, {
            headers: userService.getHeaders()
        });

        if (!isCurrent()) return;

        if (response.data.length === 0) {
            return await showMessage(root, {
                level: 1,
                knight: "cart-empty",
                title: "No orders yet.",
                text: "When you place one, you’ll find it here.",
                actions: [{ label: "Find a game", address: "#/games" }]
            });
        }

        const orders = await Promise.all(response.data.map(prepareOrder));
        const count = orders.length;

        const html = await templateBuilder.render('orders', {
            orders, count: `${count} ${count === 1 ? "order" : "orders"}`
        });

        if (!isCurrent()) return;

        root.innerHTML = html;
        pageReady();
    }
    catch (error) {
        if (!isCurrent()) return;

        // This also redraws the page, which then asks them to sign in.
        if (isSignedOutError(error)) {
            userService.expireSession();
            return;
        }

        console.error(error);
        await showStoreOffline(root);
    }
    finally {
        clearTimeout(timer);
    }
}

async function prepareOrder(order) {
    const items = await describeOrderItems(order);

    const total = items.reduce(
        (sum, item) => sum + item.total, Number(order.shippingAmount || 0)
    );

    return {
        orderId: order.orderId,
        // Without a time, "2026-12-30" would count as UTC and show as the 29th.
        date: new Date(`${order.date}T00:00`)
            .toLocaleDateString('en-US', { dateStyle: 'long' }),
        items,
        total: formatTotal(total),
        shipTo: `${order.address}, ${order.city}, ${order.state} ${order.zip}`
    };
}

// What was bought and what it cost then, even if the price has changed since.
async function describeOrderItems(order) {
    const lineItems = order.lineItems || [];

    const products = await productService.describe(
        lineItems.map(item => item.product)
    );

    return lineItems.map(({ quantity, salesPrice, discount }, index) => {
        const { productId, name, img, meta } = products[index];
        const each = Number(salesPrice) * (1 - Number(discount || 0));
        const total = each * quantity;

        return {
            productId, name, img, meta, quantity, total,
            several: quantity > 1,
            each: formatPrice(each),
            line: formatPrice(total)
        };
    });
}
