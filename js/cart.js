// The cart that slides in from the right, the checkout page and the order
// confirmation. Both carts are drawn from cartService.cart.

let checkout = null;
let orderSubmitting = false;

function cartDrawer() {
    return document.querySelector('#cart-drawer dialog');
}

async function showCart() {
    if (cartDrawer()) return;

    openDialog(await templateBuilder.render('cart-drawer', {}), {
        label: "Your cart",
        className: "drawer",
        host: 'cart-drawer',
        opener: document.querySelector('.cart-button'),
        onClose: () => {
            hideToast();
            document.getElementById('toast-place')
                .append(document.getElementById('errors'));
        }
    });

    moveToast();
    hideToast();

    await loadDrawer();
}

async function loadDrawer() {
    if (!userService.isLoggedIn() || orderSubmitting) return renderDrawer();

    await cartService.pending;

    const timer = setTimeout(() => renderDrawer({ loading: true }), 150);
    const ok = await cartService.refreshCart();

    clearTimeout(timer);

    if (userService.isLoggedIn()) await renderDrawer({ offline: !ok });
}

function closeCart() {
    cartDrawer()?.close();
}

async function renderCart() {
    await Promise.all([renderDrawer(), renderCheckout()]);
}

async function renderDrawer({ loading = false, offline = false } = {}) {
    const drawer = cartDrawer();

    if (!drawer) return;

    const turn = drawer.turn = (drawer.turn || 0) + 1;
    const signedIn = userService.isLoggedIn();

    const items = signedIn && !loading && !offline
        ? await describeCartItems() : [];

    const html = await templateBuilder.render('cart-contents', {
        signedOut: !signedIn,
        loading,
        offline,
        empty: signedIn && !loading && !offline && items.length === 0,
        hasItems: items.length > 0,
        items,
        subtotal: formatTotal(cartService.cart.total),
        placing: orderSubmitting
    }, ['cart-items']);

    if (drawer.isConnected && turn === drawer.turn) {
        redraw(drawer.querySelector('[data-part="contents"]'), html);
    }
}

async function drawCheckout() {
    const root = startPage('checkout-page', "Check out");

    root.className = 'page page--narrow';
    checkout = null;

    if (orderSubmitting) {
        return showMessage(root, {
            level: 1,
            role: "status",
            knight: "checkout",
            title: "Still placing your order.",
            text: "One moment."
        });
    }

    if (!userService.isLoggedIn()) {
        return showMessage(root, {
            level: 1,
            knight: "account",
            title: "Sign in to check out.",
            text: "Anything you added before is saved to your account.",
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
        root, '<p class="loading-text" role="status">Getting your cart…</p>'
    );

    try {
        await cartService.pending;

        if (!isCurrent()) return;

        const headers = userService.getHeaders();

        const [cart, profile] = await Promise.all([
            axios.get(`${config.baseUrl}/cart`, { headers }),
            axios.get(`${config.baseUrl}/profile`, { headers })
        ]);

        if (!isCurrent()) return;

        checkout = {
            root, profile: profile.data, failed: false, changed: false
        };

        cartService.setCart(cart.data);
        await renderCart();
        pageReady();
    }
    catch (error) {
        if (!isCurrent()) return;

        if (isSignedOutError(error)) {
            userService.expireSession();
            return;
        }

        console.error(error);
        showStoreOffline(root);
    }
    finally {
        clearTimeout(timer);
    }
}

function hasValidShipping(profile) {
    const fields = {
        address: 100,
        city: 50,
        state: 50,
        zip: 20
    };

    return Object.entries(fields).every(([field, maxLength]) => {
        const value = profile?.[field];

        return typeof value === "string"
            && value.trim().length > 0
            && value.length <= maxLength;
    });
}

// "San Jose, CA 95112"
function describeCity({ city, state, zip }) {
    return `${city}, ${findStateCode(state) || state} ${zip}`;
}

function describeMissingAddress(profile) {
    const names = {
        address: "street address", city: "city",
        state: "state", zip: "ZIP code"
    };

    const missing = Object.keys(names)
        .filter(field => !profile?.[field]?.trim())
        .map(field => names[field]);

    if (missing.length === 4) return "We don’t have your address yet.";
    if (missing.length === 0) return "Part of your address is too long.";

    const last = missing.pop();

    return `Your address is missing a ${missing.length
        ? `${missing.join(", ")} and ${last}`
        : last}.`;
}

async function describeCartItems() {
    const { items } = cartService.cart;
    const products = await productService.describe(
        items.map(item => item.product)
    );

    return items.map((item, index) => {
        const { quantity } = item;
        const product = products[index];
        const { stock, out } = product;

        return {
            ...product,
            quantity,
            line: formatPrice(item.lineTotal),
            each: quantity > 1 && product.price > 0
                ? `${quantity} × ${product.cost}`
                : "",
            soldOut: out,
            tooMany: !out && quantity > stock,
            canChange: !out,
            left: `${stock} ${stock === 1 ? "is" : "are"}`,
            atLimit: quantity === stock && stock < 5,
            lessOff: quantity <= 1 || orderSubmitting,
            moreOff: quantity >= stock || orderSubmitting
        };
    });
}

function hasStockProblem() {
    return cartService.cart.items.some(
        item => item.quantity > Number(item.product.stock)
    );
}

function isOrderUncertain() {
    return sessionStorage.getItem(getOrderKey()) !== null && !orderSubmitting;
}

// Asks the API for the tax and total. "bill" is only good for the cart it was
// worked out from, so any change to the cart needs a new one.
async function getBill() {
    const response = await axios.get(`${config.baseUrl}/orders/preview`, {
        headers: userService.getHeaders(), timeout: 15000
    });

    const { taxAmount, total } = response.data;

    return { cart: describeOrder(), taxAmount, total };
}

function hasBill(page) {
    return page.bill?.cart === describeOrder();
}

async function updateBill(page) {
    const cart = describeOrder();

    if (page.billFor === cart || orderSubmitting || cartService.pending) return;

    page.billFor = cart;
    page.billProblem = "";

    const isCurrent = () => page === checkout && page.billFor === cart;

    try {
        const bill = await getBill();

        if (isCurrent()) page.bill = bill;
    }
    catch (error) {
        if (!isCurrent()) return;

        if (isSignedOutError(error)) {
            userService.expireSession();
            return;
        }

        // 422 means the ZIP code isn't in the state they gave.
        page.billProblem = error.response?.status === 422 ? "address" : "offline";

        if (page.billProblem === "offline") console.error(error);
    }

    if (isCurrent()) await renderCheckout();
}

function retryBill() {
    if (!checkout) return;

    checkout.billFor = null;
    checkout.billProblem = "";
    renderCheckout();
}

async function renderCheckout() {
    const page = checkout;

    if (!page?.root.isConnected) return;

    if (cartService.cart.items.length === 0) {
        const hadFocus = page.root.contains(document.activeElement);

        await showMessage(page.root, {
            level: 1,
            knight: "cart-empty",
            title: "Your cart is empty.",
            text: "Pick something good and come back.",
            actions: [
                { label: "Shop all games", address: "#/games" },
                { label: "Browse retro", address: "#/retro", outline: true }
            ]
        });

        if (hadFocus) focusPlace().focus({ preventScroll: true });

        return;
    }

    const { profile } = page;

    const items = await describeCartItems();

    const count = cartService.getItemCount();
    const complete = hasValidShipping(profile);
    const wrongZip = complete && page.billProblem === "address";
    const addressOk = complete && !wrongZip;
    const uncertain = isOrderUncertain();
    const billed = addressOk && hasBill(page);
    const noBill = addressOk && !billed && page.billProblem === "offline";

    let why = "";

    if (uncertain) why = "";
    else if (hasStockProblem()) {
        why = "Fix the items marked in red, then you can order.";
    }
    else if (wrongZip) why = "Fix your address, then you can order.";
    else if (!addressOk) why = "Add your address, then you can order.";

    const html = await templateBuilder.render('checkout', {
        items,
        count: count === 1 ? "1 item" : `${count} items`,
        subtotal: formatTotal(cartService.cart.total),
        tax: billed ? formatTotal(page.bill.taxAmount) : "",
        total: billed ? formatTotal(page.bill.total) : "",
        taxPending: addressOk && !billed && !noBill,
        noBill,
        addressOk,
        addressBad: !addressOk,
        missingText: wrongZip
            ? "Your ZIP code and state don’t match."
            : addressOk ? "" : describeMissingAddress(profile),
        fixLabel: wrongZip ? "Fix address" : "Add address",
        shipTo: [profile?.firstName, profile?.lastName]
            .filter(Boolean).join(" "),
        address: profile?.address,
        city: profile?.city,
        state: findStateCode(profile?.state) || profile?.state,
        zip: profile?.zip,
        failed: page.failed && !orderSubmitting,
        changed: page.changed,
        uncertain,
        why,
        orderOff: Boolean(why) || uncertain || orderSubmitting || !billed,
        placing: orderSubmitting,
        orderLabel: orderSubmitting
            ? "Placing your order"
            : page.failed ? "Try again" : "Place order"
    }, ['cart-items']);

    if (page !== checkout || !page.root.isConnected) return;

    redraw(page.root, html);

    if (complete) updateBill(page);
}

function changeCartQuantity(productId, change) {
    if (orderSubmitting) return;

    if (checkout) checkout.failed = checkout.changed = false;
    cartService.changeQuantity(productId, change);
}

function setCartQuantity(productId, quantity) {
    if (orderSubmitting) return;

    if (checkout) checkout.failed = checkout.changed = false;
    cartService.updateQuantity(productId, quantity);
}

function removeFromCart(productId) {
    if (orderSubmitting) return;

    if (checkout) checkout.failed = checkout.changed = false;
    cartService.removeItem(productId);
}

async function undoRemove() {
    if (orderSubmitting) return;

    const productId = cartService.removed?.productId;

    hideToast();
    await cartService.undoRemove();

    // The Undo button is gone, so carry on from the item that came back.
    if ([document.body, cartDrawer()].includes(document.activeElement)) {
        (cartDrawer() || document)
            .querySelector(`[data-focus-key="remove ${productId}"]`)
            ?.focus({ preventScroll: true });
    }
}

function clearCart() {
    if (orderSubmitting) return;

    const count = cartService.getItemCount();

    confirmDialog({
        title: "Clear your cart?",
        text: count === 1
            ? "Take the 1 item out of your cart? You can’t undo this."
            : `Take all ${count} items out of your cart? You can’t undo this.`,
        stay: "Keep my cart",
        go: "Clear it",
        onGo: () => cartService.clearCart()
    });
}

/* Placing the order */

// Set just before an order is sent and removed once we know what happened. If
// it's still there, an order may have gone through, so another is not allowed.
function getOrderKey() {
    return `respawn:order-pending:${userService.getCurrentUser().userId}`;
}

// What the shopper is agreeing to: products, quantities and prices.
function describeOrder() {
    return JSON.stringify(cartService.cart.items.map(item =>
        [item.product.productId, item.quantity, Number(item.lineTotal)]
    ));
}

async function placeOrder() {
    if (orderSubmitting) return;

    if (!userService.isLoggedIn()) {
        showLoginForm();
        return;
    }

    const page = checkout;

    if (!page?.root.isConnected || !hasValidShipping(page.profile)) return;
    if (cartService.cart.items.length === 0 || hasStockProblem()) return;
    if (!hasBill(page)) return;

    const key = getOrderKey();
    const session = cartService.sessionVersion;

    if (sessionStorage.getItem(key) !== null) return;

    const isCurrent = () => session === cartService.sessionVersion;

    orderSubmitting = true;
    cartService.removed = null;
    hideToast();
    page.failed = page.changed = false;

    try {
        await renderCart();
        await cartService.pending;

        if (!page.root.isConnected || !isCurrent()) return;

        // Look at the latest stock and prices before sending anything.
        const agreedTo = describeOrder();

        try {
            const latest = await axios.get(
                `${config.baseUrl}/cart`,
                { headers: userService.getHeaders(), timeout: 15000 }
            );

            if (!page.root.isConnected || !isCurrent()) return;

            cartService.setCart(latest.data);

            if (!hasStockProblem() && describeOrder() === agreedTo) {
                const bill = await getBill();

                if (!page.root.isConnected || !isCurrent()) return;

                page.changed = bill.total !== page.bill.total;
                page.bill = bill;
            }
        }
        catch (error) {
            if (!isCurrent()) return;

            if (isSignedOutError(error)) {
                userService.expireSession();
                return;
            }

            // The address changed somewhere else. Drawing the page again says so.
            if (error.response?.status === 422) {
                page.billFor = null;
                return;
            }

            // Nothing has been sent yet, so this is a plain failure.
            page.failed = true;
            console.error(error);
            return;
        }

        if (hasStockProblem()) return;

        if (describeOrder() !== agreedTo) {
            page.changed = true;
        }

        if (page.changed) return;

        sessionStorage.setItem(key, "pending");

        let response;

        try {
            response = await axios.post(
                `${config.baseUrl}/orders`,
                {},
                {
                    headers: userService.getHeaders(),
                    timeout: 15000
                }
            );
        }
        catch (error) {
            const code = error.response?.status;
            const rejected = [400, 401, 403, 404, 409, 422].includes(code);

            if (rejected) {
                sessionStorage.removeItem(key);
            }

            if (!isCurrent()) return;

            if (isSignedOutError(error)) {
                userService.expireSession();
                return;
            }

            console.error(error);

            // Someone else got there first. The fresh cart marks what's short.
            if (code === 409 && await cartService.refreshCart()
                && hasStockProblem()) return;

            page.failed = rejected;
            return;
        }

        sessionStorage.removeItem(key);

        if (!isCurrent()) return;

        const order = response.data;

        await saveLastOrder(order, page.profile);

        checkout = null;
        cartService.setCart({ items: {}, total: 0 });

        if (page.root.isConnected) {
            // Takes checkout's place, so Back doesn't return to it.
            remember({ scroll: 0 }, '#/order-placed');
            await openPage();
        }
        else {
            showToast({
                title: "Your order is placed.",
                name: order.orderId ? `Order #${order.orderId}` : ""
            });
        }

        await cartService.loadCart();
    }
    finally {
        orderSubmitting = false;

        // Left and came back to checkout while the order was being placed.
        if (document.getElementById('checkout-page') &&
            !page.root.isConnected) openPage();

        await renderCart();
    }
}

/* Order placed. Kept for this tab, so refreshing still shows it. */

const LAST_ORDER_KEY = 'respawn:last-order';

async function saveLastOrder(order, profile) {
    const items = await describeOrderItems(order);

    sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify({
        userId: userService.getCurrentUser().userId,
        orderId: order.orderId,
        firstName: profile.firstName || userService.getDisplayName(),
        shipTo: [
            [profile.firstName, profile.lastName].filter(Boolean).join(" "),
            order.address,
            describeCity(order)
        ].filter(Boolean).join(", "),
        items,
        subtotal: formatTotal(order.subtotal),
        tax: formatTotal(order.taxAmount),
        total: formatTotal(order.total)
    }));
}

async function drawOrderPlaced() {
    const order = JSON.parse(sessionStorage.getItem(LAST_ORDER_KEY));

    if (!order || order.userId !== userService.getCurrentUser().userId) {
        remember({}, '#/');
        return openPage();
    }

    const root = startPage('order-placed-page', "Order placed");

    root.className = 'page page--narrow';

    try {
        const html = await templateBuilder.render('order-placed', order);

        if (!root.isConnected) return;

        root.innerHTML = html;
        root.querySelector('h1').focus({ preventScroll: true });
    }
    catch (error) {
        root.textContent = `Order #${order.orderId} is placed.`;
        console.error(error);
    }

    pageReady();
}
