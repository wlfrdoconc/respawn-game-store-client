
let userService;

class UserService {
    currentUser = {};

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

    setHeaderLogin() {
        const user = {
            username: this.getUserName(),
            loggedin: this.isLoggedIn(),
            loggedout: !this.isLoggedIn()
        };

        templateBuilder.build('header', user, 'header-user', () => {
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

        this.saveUser(response.data);
        this.setHeaderLogin();

        axios.defaults.headers.common.Authorization =
            `Bearer ${this.currentUser.token}`;

        productService.enableButtons();
        cartService.loadCart();
    }

    logout() {
        localStorage.removeItem('user');

        delete axios.defaults.headers.common.Authorization;

        this.currentUser = {};

        cartService.resetCart();

        document.getElementById('main').replaceChildren();

        this.setHeaderLogin();

        productService.enableButtons();

        loadHome();
    }

}

document.addEventListener('DOMContentLoaded', () => {
    userService = new UserService();
    userService.setHeaderLogin();
});
