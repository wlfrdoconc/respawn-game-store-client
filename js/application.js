
function showLoginForm() {
    templateBuilder.build('login-form', {}, 'login');
}

function hideModalForm() {
    templateBuilder.clear('login');
}

function login() {
    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    userService.login(username, password);
    hideModalForm()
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

function addProductToCart(productId)
{
    if (!userService.isLoggedIn())
    {
        showLoginForm();
        return;
    }

    cartService.addToCart(productId);
}

let productDetailReturn = () => loadCatalog();

function backFromProductDetail()
{
    productDetailReturn();
}

async function showProductDetail(productId)
{
    const main = document.getElementById('main');

    const fromHome = document.getElementById('home-featured');
    const categoryId = productService.filter.cat || 0;

    productDetailReturn = fromHome
        ? () => loadHome()
        : () => loadCatalog(categoryId);

    const loading = document.createElement('div');

    loading.className = 'product-detail-page';
    loading.textContent = "Loading product...";

    main.replaceChildren(loading);

    try
    {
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
    catch (error)
    {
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

function loadCatalog(categoryId = 0) {
    productService.clearCategoryFilter();
    productService.clearMinPriceFilter();
    productService.clearMaxPriceFilter();
    productService.clearSubcategoryFilter();

    productService.addCategoryFilter(categoryId);

    templateBuilder.build('catalog', {}, 'main', () => {
        productService.search();

        categoryService.getAllCategories(categories => {
            if (!document.getElementById('category-select')) return;

            loadCategories(categories);

            document.getElementById('category-select').value =
                categoryId;
        });
    });
}

function editProfile() {
    profileService.loadProfile();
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

function clearCart() {
    cartService.clearCart();
    cartService.loadCartPage();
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
    // const slider = document.getElementById("min-price");
    const label = document.getElementById("min-price-display")
    label.innerText = control.value;

    const value = control.value != 0 ? control.value : "";
    productService.addMinPriceFilter(value)
    productService.search();

}

function setMaxPrice(control) {
    // const slider = document.getElementById("min-price");
    const label = document.getElementById("max-price-display")
    label.innerText = control.value;

    const value = control.value != 200 ? control.value : "";
    productService.addMaxPriceFilter(value)
    productService.search();

}

function closeError(control) {
    setTimeout(() => {
        control.click();
    }, 3000);
}

document.addEventListener('DOMContentLoaded', () => {

    loadHome();
});
