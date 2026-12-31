
let userService;

class UserService {
    currentUser = {};

    // Who was signed in when the session ran out, until someone signs in.
    expiredUserId = null;

    constructor() {
        this.loadUser();
    }

    getHeader() {
        if (this.currentUser.token) {
            return {
                'Authorization': `Bearer ${this.currentUser.token}`
            };
        }

        return {};
    }

    saveUser(user) {
        this.currentUser = {
            token: user.token,
            userId: user.user.id,
            username: user.user.username,
            role: user.user.authorities[0].name
        }
        localStorage.setItem('user', JSON.stringify(this.currentUser));
    }

    loadUser() {
        const user = localStorage.getItem('user');
        if (user) {
            this.currentUser = JSON.parse(user);
            axios.defaults.headers.common = { 'Authorization': `Bearer ${this.currentUser.token}` }
        }
    }

    getHeaders() {
        const headers = {
            'Content-Type': 'application/json'
        }

        if (this.currentUser.token) {
            headers.Authorization = `Bearer ${this.currentUser.token}`;
        }

        return headers;
    }

    getUserName() {
        return this.isLoggedIn() ? this.currentUser.username : '';
    }

    isLoggedIn() {
        return this.currentUser.token !== undefined;
    }

    getCurrentUser() {
        return this.currentUser;
    }

    getDisplayName() {
        const username = this.getUserName();

        return username.charAt(0).toUpperCase() + username.slice(1);
    }

    setHeaderLogin() {
        const user = {
            displayName: this.getDisplayName(),
            loggedin: this.isLoggedIn(),
            loggedout: !this.isLoggedIn()
        };

        const typed = document.getElementById('store-search')?.value;

        templateBuilder.build('header', user, 'header-user', () => {
            document.getElementById('store-search').value =
                typed ?? catalog?.query ?? "";
            markActiveSection(location.hash.match(/^#\/([a-z]*)/)?.[1]);
            cartService?.updateCartDisplay();
        });
    }

    async register(username, password, confirmPassword) {
        const url = `${config.baseUrl}/register`;

        return axios.post(url, {
            username,
            password,
            confirmPassword,
            role: "USER"
        });
    }

    async login(username, password) {
        const url = `${config.baseUrl}/login`;

        const response = await axios.post(url, {
            username,
            password
        });

        cartService.resetCart();

        this.expiredUserId = null;
        this.saveUser(response.data);
        this.setHeaderLogin();

        axios.defaults.headers.common.Authorization =
            `Bearer ${this.currentUser.token}`;

        templateBuilder.clear('session-banner');
    }

    clearUser() {
        localStorage.removeItem('user');
        sessionStorage.removeItem(LAST_ORDER_KEY);

        delete axios.defaults.headers.common.Authorization;

        this.currentUser = {};

        cartService.resetCart();

        this.setHeaderLogin();
    }

    logout() {
        this.expiredUserId = null;
        this.clearUser();

        templateBuilder.clear('session-banner');
        goTo('#/');
    }

    // The API stopped accepting the sign-in. Stay on the page and say so.
    expireSession() {
        if (!this.isLoggedIn()) return;

        this.expiredUserId = this.currentUser.userId;
        this.clearUser();

        hideToast();

        templateBuilder.build('session-banner', {}, 'session-banner');

        if (document.querySelector('#checkout-page, #orders-page')) openPage();
    }

}

document.addEventListener('DOMContentLoaded', () => {
    userService = new UserService();
    userService.setHeaderLogin();
});
