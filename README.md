# Respawn Game Store: Client

> **Capstone 3: E-Commerce API & Site**
> Year Up United, Application Development, Fall 2026
> Developed by Wilfredo Concepcion

Respawn is an online store for video games, consoles and collectibles, from the SNES to the Switch 2. This repository is the website. Its products, carts, profiles and orders come from the [Respawn Game Store API](https://github.com/wlfrdoconc/respawn-game-store-api).

It's a demo store. No payment is collected.

![The Respawn homepage](docs/screenshots/home.jpg)

## What you can do

- **Browse and filter** by platform, genre and price, and sort the results. The filters are part of the address, so refreshing or sharing a link keeps them.
- **Search** by name, platform or genre, with suggestions as you type.
- **Shop** with a cart that slides in from the side. It's saved to your account, so it's still there the next time you sign in.
- **Check out** with a saved address. The store blocks accidental double orders and won't let you order more than is in stock.
- **See the tax before you order.** It's estimated from the state your ZIP code is in, without city or county taxes.
- **Look back at past orders** from your profile, newest first, with what you paid at the time.
- **Read about the project** and who made it, from **About** in the footer.
- **Use it your way:** it works with a keyboard, fits phone screens, and has a switch for turning animations off.

| Filters | Cart |
| --- | --- |
| ![Console games filtered to Nintendo 64](docs/screenshots/filters.jpg) | ![The cart open beside the catalog](docs/screenshots/cart.jpg) |

| Checkout | Phone |
| --- | --- |
| ![The checkout page](docs/screenshots/checkout.jpg) | <img src="docs/screenshots/phone.jpg" alt="The homepage on a phone" width="260"> |

## How to run it

You need JDK 17 or newer, MySQL, and a static web server such as the Live Server extension for VS Code.

1. **Set up the database.** In the API repository, run `database/create_database_videogamestore.sql` once. It creates the tables and the first 62 products.

   > This script deletes any existing `videogamestore` database first, so don't run it again on one you want to keep.

2. **Add the full catalog.** This adds 212 more products and changes nothing that's already there:

   ```bash
   mysql --default-character-set=utf8mb4 -u root -p videogamestore < database/expand_catalog_videogamestore.sql
   ```

   Made your database before sales tax was added? Also run `database/add_order_tax_videogamestore.sql` once, the same way. It adds one column to `orders`.

3. **Start the API.** Set `DB_USERNAME` and `DB_PASSWORD` to your MySQL login, then run `./mvnw spring-boot:run`. It runs at `http://localhost:8080`.

4. **Open the site.** Open this folder in VS Code, right-click `index.html` and choose **Open with Live Server**. There's nothing to install or build.

5. **Create an account** from **Sign in** in the header to use the cart and checkout.

If your API runs somewhere else, change `baseUrl` in `js/config.js`.

## Built with

HTML, CSS, JavaScript, Bootstrap, Mustache for the templates and Axios for the API requests.

| Folder | What's in it |
| --- | --- |
| `js/services/` | Requests to the API: products, sign-in, profile and cart |
| `js/` | One file per page, plus `router.js`, which matches addresses to pages |
| `templates/` | The Mustache templates |
| `css/main.css` | All of the store's own styles |
| `images/` | Product pictures ([sources](docs/image-sources.md)) and the store's knight |

## An interesting piece of code

The API filters by one category and one genre at a time, but shoppers can tick several genres, and a page like Systems covers two categories. This method in `js/services/products-service.js` bridges that gap:

```js
async find({ categoryIds = [], genres = [], min = null, max = null }) {
    const { categories, details } = this.store;

    const requests = (categoryIds.length ? categoryIds : [null])
        .flatMap(cat => (genres.length ? genres : [null])
            .map(subCategory => axios.get(`${config.baseUrl}/products`, {
                params: { cat, subCategory, minPrice: min, maxPrice: max }
            }))
        );

    return (await Promise.all(requests))
        .flatMap(response => response.data)
        .map(product => this.prepare(product, categories, details))
        .sort((a, b) => a.productId - b.productId);
}
```

It makes one request for every pairing of category and genre, sends them all at once, and joins the answers into one list. When nothing is ticked, `[null]` still produces one request, and Axios leaves empty values out of the address, so the same code covers "no filter" too. A product has only one category and one genre, so nothing appears twice.
