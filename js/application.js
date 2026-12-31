// The last script. The pages live in home, catalog, product, cart and profile.

async function addProductToCart(productId, quantity = 1) {
    if (userService.isLoggedIn()) {
        return cartService.addToCart(productId, quantity);
    }

    const product = productService.store?.products.find(
        product => product.productId === productId
    );

    showLoginForm(product && {
        productId, quantity, name: product.name, img: product.img
    });
}

document.addEventListener('DOMContentLoaded', () => {
    loadHome();
});
