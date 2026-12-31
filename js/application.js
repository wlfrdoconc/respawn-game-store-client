
function showLoginForm() {
    templateBuilder.build('login-form', {}, 'login');
}

function hideModalForm() {
    templateBuilder.clear('login');
}

async function login() {
    const username =
        document.getElementById("username").value.trim();

    const password =
        document.getElementById("password").value;

    const errorMessage =
        document.getElementById("login-error");

    const button =
        document.getElementById("login-button");

    if (button.disabled) return;

    errorMessage.textContent = "";
    button.disabled = true;
    button.textContent = "Signing in...";

    try {
        await userService.login(username, password);

        hideModalForm();
    }
    catch (error) {
        errorMessage.textContent =
            [401, 403].includes(error.response?.status)
                ? "Incorrect username or password."
                : "Unable to sign in. Please try again.";
    }
    finally {
        button.disabled = false;
        button.textContent = "Sign in";
    }
}

function togglePasswordVisibility() {
    const password = document.getElementById("password");

    password.type = password.type === "password"
        ? "text"
        : "password";
}

function showRegisterForm() {
    templateBuilder.build('register-form', {}, 'login');
}

function toggleRegisterPassword(visible) {
    const type = visible ? "text" : "password";

    document.getElementById("register-password").type = type;
    document.getElementById("confirm-password").type = type;
}

async function registerAccount() {
    const username =
        document.getElementById("register-username").value.trim();

    const password =
        document.getElementById("register-password").value;

    const confirmPassword =
        document.getElementById("confirm-password").value;

    const status =
        document.getElementById("register-status");

    const button =
        document.getElementById("register-button");

    if (button.disabled) return;

    status.className = "text-danger";

    if (!username || !password || !confirmPassword) {
        status.textContent = "Please complete all fields.";
        return;
    }

    if (password !== confirmPassword) {
        status.textContent = "Passwords do not match.";
        return;
    }

    button.disabled = true;
    button.textContent = "Creating account...";
    status.textContent = "";

    let registered = false;

    try {
        await userService.register(
            username,
            password,
            confirmPassword
        );

        registered = true;

        status.className = "text-success";
        status.textContent =
            "Account created successfully. You can now sign in.";

        button.textContent = "Account created";
    }
    catch (error) {
        status.textContent =
            "Registration failed. Check your information or try another username.";
    }
    finally {
        if (!registered) {
            button.disabled = false;
            button.textContent = "Create account";
        }
    }
}

function showImageDetailForm(product, imageUrl) {
    const imageDetail = {
        name: product,
        imageUrl: imageUrl
    };

    templateBuilder.build('image-detail', imageDetail, 'login')
}

function loadHome() {
    templateBuilder.build('home', {}, 'main', () => {
        loadHomeCategories();
        loadFeaturedProducts();
    });
}

function loadHomeCategories() {
    const categoryImages = {
        "Console Games": "images/branding/console-games.png",
        "PC Games": "images/branding/pc-games.png",
        "Gaming Accessories": "images/branding/accessories.png"
    };

    categoryService.getAllCategories(categories => {
        if (!document.getElementById('home-categories')) return;

        categories.forEach(category => {
            category.imageUrl =
                categoryImages[category.name] || "images/products/no-image.jpg";
        });

        templateBuilder.build(
            'home-categories',
            { categories },
            'home-categories'
        );
    });
}

async function loadFeaturedProducts() {
    const container = document.getElementById('home-featured');

    try {
        const products = await productService.getDisplayData(
            `${config.baseUrl}/products`
        );

        const featured = products
            .filter(product => product.featured)
            .slice(0, 4);

        if (!container?.isConnected) return;

        if (featured.length === 0) {
            container.textContent = "No featured games available.";
            return;
        }

        templateBuilder.build(
            'product',
            { products: featured },
            'home-featured'
        );
    }
    catch (error) {
        if (container?.isConnected) {
            container.textContent = "Unable to load featured games.";
        }
    }
}

function addProductToCart(productId) {
    if (!userService.isLoggedIn()) {
        showLoginForm();
        return;
    }

    cartService.addToCart(productId);
}

let productDetailReturn = () => loadCatalog();

function backFromProductDetail() {
    productDetailReturn();
}

async function showProductDetail(productId) {
    const main = document.getElementById('main');

    const fromHome = document.getElementById('home-featured');
    const categoryId = productService.filter.cat || 0;

    productDetailReturn = fromHome
        ? () => loadHome()
        : () => loadCatalog(categoryId, true);

    const loading = document.createElement('div');

    loading.className = 'product-detail-page';
    loading.textContent = "Loading product...";

    main.replaceChildren(loading);

    try {
        const product = await productService.getDisplayData(
            `${config.baseUrl}/products/${productId}`
        );

        if (!loading.isConnected) return;

        templateBuilder.build(
            'product-detail',
            product,
            'main',
            () => {
                window.scrollTo(0, 0);
                main.scrollTop = 0;
            }
        );
    }
    catch (error) {
        if (!loading.isConnected) return;

        loading.innerHTML = `
            <button class="detail-back"
                    onclick="backFromProductDetail()">
                ← Back to products
            </button>

            <p>Unable to load product.</p>
        `;

        console.error(error);
    }
}

function loadCatalog(categoryId = 0, preserveFilters = false) {
    if (!preserveFilters) {
        productService.clearCategoryFilter();
        productService.clearMinPriceFilter();
        productService.clearMaxPriceFilter();
        productService.clearSubcategoryFilter();

        productService.titleSearch = "";
        productService.addCategoryFilter(categoryId);
    }

    templateBuilder.build('catalog', {}, 'main', () => {

        const filter = productService.filter;

        document.getElementById('title-search').value =
            productService.titleSearch;

        document.getElementById('subcategory-select').value =
            filter.subCategory || "";

        document.getElementById('min-price').value =
            filter.minPrice ?? 0;

        document.getElementById('max-price').value =
            filter.maxPrice ?? 200;

        document.getElementById('min-price-display').innerText =
            filter.minPrice ?? 0;

        document.getElementById('max-price-display').innerText =
            filter.maxPrice == null
                ? "Any"
                : `$${filter.maxPrice}`;

        productService.search();

        const select = document.getElementById('category-select');

        categoryService.getAllCategories(categories => {

            if (!select.isConnected) return;

            loadCategories(categories);

            select.value = filter.cat || 0;
        });
    });
}

function editProfile(returnToCheckout = false) {
    profileService.loadProfile(returnToCheckout);
}

function saveProfile() {
    const firstName = document.getElementById("firstName").value;
    const lastName = document.getElementById("lastName").value;
    const phone = document.getElementById("phone").value;
    const email = document.getElementById("email").value;
    const address = document.getElementById("address").value;
    const city = document.getElementById("city").value;
    const state = document.getElementById("state").value;
    const zip = document.getElementById("zip").value;

    const profile = {
        firstName,
        lastName,
        phone,
        email,
        address,
        city,
        state,
        zip
    };

    profileService.updateProfile(profile);
}

function showCart() {
    cartService.loadCartPage();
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

async function showCheckout() {
    if (orderSubmitting) return;

    if (!userService.isLoggedIn()) {
        showLoginForm();
        return;
    }

    const main = document.getElementById('main');
    const session = cartService.sessionVersion;

    main.innerHTML = `
        <div id="checkout-root">
            Loading checkout...
        </div>
    `;

    const root = document.getElementById('checkout-root');
    const headers = userService.getHeaders();

    const isCurrent = () =>
        root.isConnected &&
        session === cartService.sessionVersion;

    try {
        await cartService.pending;

        if (!isCurrent()) return;

        const cartResponse = await axios.get(
            `${config.baseUrl}/cart`,
            { headers }
        );

        if (!isCurrent()) return;

        cartService.setCart(cartResponse.data);

        if (cartService.cart.items.length === 0) {
            showCart();
            return;
        }

        const [profileResponse, templateResponse] =
            await Promise.all([
                axios.get(`${config.baseUrl}/profile`, { headers }),
                axios.get('templates/checkout.html')
            ]);

        if (!isCurrent()) return;

        const profile = profileResponse.data;
        const shippingValid = hasValidShipping(profile);

        const orderUncertain =
            sessionStorage.getItem(getOrderKey()) !== null;

        const items = cartService.cart.items.map(item => ({
            name: item.product.name,
            imageUrl: item.product.imageUrl,
            quantity: item.quantity,
            lineTotal: Number(item.lineTotal).toFixed(2)
        }));

        const data = {
            firstName: profile?.firstName || "",
            lastName: profile?.lastName || "",
            address: profile?.address || "",
            city: profile?.city || "",
            state: profile?.state || "",
            zip: profile?.zip || "",
            shippingValid,
            shippingInvalid: !shippingValid,
            orderUncertain,

            orderDisabled: !shippingValid || orderUncertain
                ? "disabled"
                : "",

            items,
            itemCount: cartService.getItemCount(),
            subtotal: Number(cartService.cart.total).toFixed(2)
        };

        root.innerHTML = Mustache.render(
            templateResponse.data,
            data
        );

        root.dataset.shippingValid = String(shippingValid);

        window.scrollTo(0, 0);
    }
    catch (error) {
        if (!isCurrent()) return;

        if ([401, 403].includes(error.response?.status)) {
            userService.logout();
            showLoginForm();
            return;
        }

        root.innerHTML = `
            <p>Unable to load checkout information.</p>
            <button class="btn btn-primary"
                    onclick="showCheckout()">
                Retry
            </button>
            <button class="continue-shopping"
                    onclick="showCart()">
                Back to cart
            </button>
        `;

        console.error(error);
    }

    console.error(error);
}

let orderSubmitting = false;

function getOrderKey() {
    return `respawn:order-pending:${userService.getCurrentUser().userId}`;
}

async function placeOrder() {
    if (orderSubmitting) return;

    if (!userService.isLoggedIn()) {
        showLoginForm();
        return;
    }

    const root = document.getElementById('checkout-root');
    const button = document.getElementById('place-order-button');
    const status = document.getElementById('order-status');

    if (!root || !button || button.disabled) return;
    if (root.dataset.shippingValid !== "true") return;

    if (cartService.cart.items.length === 0) {
        showCart();
        return;
    }

    const key = getOrderKey();
    const session = cartService.sessionVersion;

    if (sessionStorage.getItem(key) !== null) return;

    orderSubmitting = true;
    button.disabled = true;
    button.textContent = "Placing order...";

    let confirmed = false;

    try {
        await cartService.pending;

        if (!root.isConnected ||
            session !== cartService.sessionVersion) return;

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
            const rejected = [400, 401, 403, 404, 409, 422]
                .includes(code);

            if (rejected) {
                sessionStorage.removeItem(key);
            }

            if (session !== cartService.sessionVersion) return;

            if ([401, 403].includes(code)) {
                userService.logout();
                showLoginForm();
                return;
            }

            status.textContent = rejected
                ? "Unable to place order. Check your cart and shipping information."
                : "Order status is uncertain. Do not submit another order until verified.";

            console.error(error);
            return;
        }

        confirmed = true;
        sessionStorage.removeItem(key);

        if (session !== cartService.sessionVersion) return;

        cartService.setCart({
            items: {},
            total: 0
        });

        if (root.isConnected) {
            await showOrderConfirmation(response.data, root, session);
        }

        await cartService.loadCart();
    }
    finally {
        orderSubmitting = false;

        if (button.isConnected) {
            button.textContent = "Place order";
            button.disabled =
                confirmed || sessionStorage.getItem(key) !== null;
        }
    }
}


async function showOrderConfirmation(order, root, session) {
    const items = (order.lineItems || []).map(item => ({
        name: item.product.name,
        imageUrl: item.product.imageUrl,
        quantity: item.quantity,
        lineTotal: (
            Number(item.salesPrice) *
            item.quantity *
            (1 - Number(item.discount || 0))
        ).toFixed(2)
    }));

    const subtotal = items.reduce(
        (total, item) => total + Number(item.lineTotal),
        0
    ).toFixed(2);

    const data = {
        orderId: order.orderId,
        hasOrderId: Boolean(order.orderId),
        address: order.address,
        city: order.city,
        state: order.state,
        zip: order.zip,
        items,
        subtotal
    };

    try {
        const response = await axios.get(
            'templates/order-confirmation.html'
        );

        if (!root.isConnected ||
            session !== cartService.sessionVersion) return;

        root.innerHTML = Mustache.render(response.data, data);

        window.scrollTo(0, 0);
    }
    catch (error) {
        if (!root.isConnected ||
            session !== cartService.sessionVersion) return;

        root.textContent =
            `Order #${order.orderId} was successfully placed.`;

        console.error(error);
    }
}

function clearCart() {
    if (confirm("Remove all items from your cart?")) {
        cartService.clearCart();
    }
}

function setCategory(control) {
    productService.addCategoryFilter(control.value);
    productService.search();

}

function setSubcategory(control) {
    productService.addSubcategoryFilter(control.value);
    productService.search();

}

function setMinPrice(control) {
    const max = document.getElementById("max-price");

    if (Number(control.value) > Number(max.value)) {
        control.value = max.value;
    }

    document.getElementById("min-price-display")
        .innerText = control.value;

    productService.addMinPriceFilter(control.value);
    productService.search();
}

function setMaxPrice(control) {
    const min = document.getElementById("min-price");

    if (Number(control.value) < Number(min.value)) {
        control.value = min.value;
    }

    document.getElementById("max-price-display")
        .innerText = control.value == 200
            ? "Any"
            : `$${control.value}`;

    productService.addMaxPriceFilter(
        control.value == 200 ? "" : control.value
    );

    productService.search();
}

function searchByTitle() {
    productService.titleSearch =
        document.getElementById('title-search').value;

    productService.search();
}

function clearFilters() {
    loadCatalog();
}

function closeError(control) {
    setTimeout(() => {
        control.click();
    }, 3000);
}

document.addEventListener('DOMContentLoaded', () => {
    loadHome();
});
