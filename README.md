<div align="center">

# DigiBazaar

### A clean, full-stack storefront for browsing, buying, and managing products.

Built with **Node.js**, **Express**, **EJS**, and **MySQL**.

![Node.js](https://img.shields.io/badge/Node.js-supported-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![EJS](https://img.shields.io/badge/Views-EJS-B4CA65)
![MySQL](https://img.shields.io/badge/Database-MySQL-4479A1?logo=mysql&logoColor=white)

</div>

---

## About

DigiBazaar is an e-commerce web app with a customer storefront and a role-protected admin area. Browse and filter a product catalog, manage a cart, place orders, and handle catalog and order operations from the admin dashboard.

DigiBazaar is a full-stack e-commerce web application developed with Node.js, Express.js, and MySQL, supporting role-based access control and PayPal Sandbox checkout flows.
## Features

- Product catalog with search, category filters, sorting, and price ranges
- Customer sign-up, login, and profile management
- Session-based shopping cart and checkout flow
- Order history and order status management
- Admin tools for products, categories, users, and orders
- MySQL schema setup and a Faker-powered demo data seeder
- Responsive storefront templates rendered with EJS

## Built with

| Layer | Technology |
| --- | --- |
| Server | Node.js, Express |
| Views | EJS |
| Database | MySQL with `mysql2` |
| Authentication | Express sessions, `bcryptjs` |
| Configuration | `dotenv` |
| Demo catalog | `@faker-js/faker` |

## Getting started

### Prerequisites

- Node.js **20.19+, 22.13+, 23.5+, or 24+**
- npm **10+**
- MySQL server and a MySQL account allowed to create the `digibazaar` database

### 1. Get the code and install dependencies

```bash
git clone https://github.com/<your-username>/digibazaar.git
cd digibazaar
npm install
```

### 2. Configure the environment

Copy `.env.example` to `.env`, then set your local MySQL credentials. Keep `.env` private; it is excluded from Git.

```bash
copy .env.example .env
```

On macOS or Linux, use `cp .env.example .env` instead. Set `SESSION_SECRET` to a long, unique random value. `PAYPAL_CLIENT_ID` is optional and only needed when configuring PayPal checkout.

### 3. Create and seed the database

```bash
npm run dbseed
```

This command initializes the schema and then populates demo categories, users, and products. **It drops and recreates the app tables, then seeds demo data; do not run it against a database containing data you need to keep.** The schema initializer uses the database name `digibazaar`.

The demo admin account is `admin@digibazaar.com` with password `password123`. It is for local development only—change or remove it before deploying anywhere public.

### 4. Start the app

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000). Set `PORT` in `.env` to use a different port.

## Project structure

```text
.
├── app.js                 # Express app and middleware
├── config/                # MySQL connection, schema, and seed scripts
├── controllers/           # Request handlers
├── middleware/            # Authentication and role checks
├── public/                # CSS and browser-side JavaScript
├── routes/                # Express routes
└── views/                 # EJS pages and shared partials
```

## Upload this project to GitHub

Create an **empty** repository on GitHub (do not initialize it with a README), then from this project directory run:

```bash
git add .
git status
```

Check that `.env`, `node_modules/`, and `user_details.txt` are **not** staged. Then commit and push, replacing the URL with your repository's URL:

```bash
git commit -m "Prepare DigiBazaar for GitHub"
git remote add origin https://github.com/<your-username>/digibazaar.git
git push -u origin main
```

If GitHub suggests a different remote URL, use that URL. Never push passwords, API keys, real user data, or `.env` files.

## License

Distributed under the MIT License. See [LICENSE](./LICENSE) for details.
