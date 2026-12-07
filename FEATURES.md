# Cloth Flex API — Feature Guide

This guide explains what the API can do, how each feature behaves, and includes
example requests and responses. For setup and deployment, see
[README.md](./README.md).

Base URL (local): `http://localhost:4000/api`
Interactive docs: `http://localhost:4000/api-docs`

## Contents

1. [Roles and authentication](#1-roles-and-authentication)
2. [Response format](#2-response-format)
3. [Health](#3-health)
4. [Auth](#4-auth)
5. [Categories](#5-categories)
6. [Products](#6-products)
7. [Cart](#7-cart)
8. [Orders](#8-orders)
9. [Inventory](#9-inventory)
10. [Customers](#10-customers)
11. [Payments](#11-payments)
12. [Business rules](#12-business-rules)
13. [Endpoint index](#13-endpoint-index)
14. [Error handling](#14-error-handling)

---

## 1. Roles and authentication

There are two roles:

| Role | Capabilities |
| --- | --- |
| `customer` | Browse products/categories, manage their own cart, create orders, view their own orders, pay for orders |
| `admin` | Everything a customer can do, plus product/category management, inventory, all orders, all customers, and order deletion |

Authentication flow:

1. `POST /api/auth/register` creates a `customer`.
2. `POST /api/auth/login` returns user data and sets an **httpOnly cookie**
   named `access_token` (valid for 1 hour).
3. Protected routes read that cookie. The browser sends it automatically when
   `credentials: "include"` is used.
4. `POST /api/auth/logout` clears the cookie.

In production the cookie is `Secure` and `SameSite=None`, so the API and
frontend must both use HTTPS, and `FRONTEND_URL` must match the frontend origin.

Admin users are not created through registration. Use `bun run admin:create`
(see README).

Requests without a valid cookie return `401`. Requests with a non-admin cookie
to an admin route return `403`.

---

## 2. Response format

Success responses use a consistent envelope:

```json
{
  "success": true,
  "message": "Products retrieved successfully",
  "data": { },
  "statusCode": 200,
  "extra": {}
}
```

Errors use:

```json
{
  "success": false,
  "message": "Product not found",
  "data": null,
  "statusCode": 404,
  "extra": {}
}
```

HTTP status codes: `200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`.

---

## 3. Health

### `GET /api/health`

Public. Used by Render and uptime monitors.

```json
{
  "success": true,
  "message": "Service is healthy",
  "data": {
    "status": "ok",
    "uptime": 1234.56,
    "timestamp": "2026-12-07T10:00:00.000Z"
  }
}
```

---

## 4. Auth

### `POST /api/auth/register`

Public. Creates a customer account.

Request:

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "secret123"
}
```

Validation:

- `name`: at least 2 characters
- `email`: valid email and unique
- `password`: at least 6 characters

Response `201` contains the user without the password. Duplicate email returns
`409` (`User already exists`).

### `POST /api/auth/login`

Public. Verifies credentials, sets the `access_token` cookie, and returns the
user.

```json
{
  "email": "jane@example.com",
  "password": "secret123"
}
```

Response `200`:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Jane Doe",
      "email": "jane@example.com",
      "role": "customer",
      "createdAt": "2026-12-07T10:00:00.000Z"
    }
  },
  "statusCode": 200
}
```

Wrong email or password returns `401` (`Invalid credentials`).

### `POST /api/auth/logout`

Requires auth. Clears the cookie.

---

## 5. Categories

Categories group products. Each product belongs to exactly one category.

### `POST /api/categories` — admin

```json
{
  "name": "Hoodies",
  "isVisible": true
}
```

- `name` must be unique.
- `isVisible` defaults to `true`.
- `productsCount` starts at `0` and is maintained by product create/delete.

### `GET /api/categories` — authenticated

Returns all categories ordered by creation date.

### `GET /api/categories/:id` — authenticated

Returns one category or `404`.

### `PATCH /api/categories/:id` — admin

Accepts any of `name`, `isVisible`. Rejects a name already used by another
category.

### `DELETE /api/categories/:id` — admin

Deletes the category. Products reference the category with `ON DELETE cascade`,
so deleting a category also deletes its products. Use with care.

---

## 6. Products

### `GET /api/products` — authenticated

Pagination and filters:

| Query | Type | Description |
| --- | --- | --- |
| `page` | integer | Page number, default `1` |
| `limit` | integer | Items per page, default `10` |
| `search` | string | Case-insensitive name search |
| `categoryId` | uuid | Filter by category |
| `size` | string | Filter by size (e.g. `XL`) |
| `gender` | enum | `MEN`, `WOMEN`, or `UNISEX` |

Response includes `page`, `limit`, `total`, `totalPages`, and `data`.

### `GET /api/products/:id` — authenticated

Returns one product or `404`.

### `POST /api/products` — admin

```json
{
  "name": "Premium Hoodie",
  "description": "Heavyweight cotton hoodie",
  "price": 150,
  "categoryId": "category-uuid",
  "size": "XL",
  "gender": "MEN",
  "quantity": 12
}
```

Rules:

- Product names must be unique (case-sensitive check).
- `description` needs at least 10 characters.
- `price` must be a positive number.
- `quantity` defaults to `0`.
- A SKU is generated automatically from the name plus a random suffix.
- `status` and `level` are derived from the quantity (see
  [inventory rules](#inventory-rules)).
- `images` starts empty; upload them next.
- The category's `productsCount` is incremented.

### `POST /api/products/:productId/images` — admin

`multipart/form-data` with an `images` field. Accepts up to **5** files per
request. Images are uploaded to Cloudinary under `clothflex/products` and the
returned URLs are appended to the product's `images` array.

```bash
curl -X POST http://localhost:4000/api/products/<id>/images \
  -b cookies.txt \
  -F "images=@hoodie-front.jpg" \
  -F "images=@hoodie-back.jpg"
```

### `PATCH /api/products/:id` — admin

Accepts partial updates: `name`, `description`, `price`, `categoryId`, `size`,
`quantity`, `images`, `gender`. When `quantity` changes, `status` and `level`
are recalculated.

### `DELETE /api/products/:id` — admin

Deletes the product and decrements the category's `productsCount`.

Product shape:

```json
{
  "id": "uuid",
  "name": "Premium Hoodie",
  "description": "Heavyweight cotton hoodie",
  "sku": "PREM-A1B2",
  "price": "150.00",
  "images": ["https://res.cloudinary.com/..."],
  "categoryId": "uuid",
  "size": "XL",
  "gender": "MEN",
  "quantity": 12,
  "level": 100,
  "status": "IN_STOCK",
  "createdAt": "2026-12-07T10:00:00.000Z",
  "updatedAt": "2026-12-07T10:00:00.000Z"
}
```

---

## 7. Cart

Every authenticated user has exactly one cart, created on first use. All cart
routes require authentication and only operate on the caller's cart.

### `GET /api/cart`

Returns the cart with its items joined to product data:

```json
{
  "success": true,
  "message": "Cart retrieved successfully",
  "data": {
    "id": "cart-uuid",
    "userId": "user-uuid",
    "items": [
      {
        "id": "cart-item-uuid",
        "quantity": 2,
        "productId": "product-uuid",
        "name": "Premium Hoodie",
        "price": "150.00",
        "images": ["https://res.cloudinary.com/..."]
      }
    ]
  }
}
```

### `POST /api/cart`

```json
{
  "productId": "product-uuid",
  "quantity": 2
}
```

- Validates the product exists and has enough stock.
- If the item is already in the cart, quantities are merged and re-checked
  against stock.

### `PATCH /api/cart/items/:id`

```json
{ "quantity": 5 }
```

Updates a cart item quantity after checking stock. Returns `403` if the item
belongs to another user's cart.

### `DELETE /api/cart/items/:id`

Removes one item from the cart (ownership checked).

### `DELETE /api/cart/clear`

Empties the cart but keeps the cart record.

---

## 8. Orders

### `POST /api/orders` — authenticated

Creates an order for the logged-in user. The body accepts an optional
`userId`, `guestId`, and `email`, plus line items.

```json
{
  "email": "jane@example.com",
  "items": [
    { "productId": "product-uuid", "quantity": 2 }
  ]
}
```

Behavior:

- Requires at least one item.
- Every product must exist and have enough stock.
- `totalAmount` is computed from current product prices.
- The order and its items are written in a single transaction.
- Product quantity is reduced and inventory `status`/`level` recalculated.
- New orders start as `PENDING`.

Statuses: `PENDING`, `PAID`, `SHIPPED`, `CANCELLED`.

### `GET /api/orders` — admin

Returns all orders with customer name, email, items (name/size/quantity/price),
date, status, and total.

### `GET /api/orders/stats` — admin

```json
{
  "totalOrders": 120,
  "pending": 10,
  "shipped": 80
}
```

### `GET /api/orders/user` — authenticated

Returns the caller's orders. Returns an empty array when there are none.

### `GET /api/orders/:id` — authenticated

Returns the order plus its raw order items, or `404`.

### `DELETE /api/orders/:id` — admin

Deletes an order. `order_items` and `payments` cascade-delete with it.

---

## 9. Inventory

### `GET /api/inventory` — admin

Returns dashboard stats and a table of products.

```json
{
  "stats": {
    "totalSkus": 10,
    "inStock": 6,
    "lowStock": 2,
    "outOfStock": 2
  },
  "products": [
    {
      "sku": "PREM-A1B2",
      "name": "Premium Hoodie",
      "size": "XL",
      "category": "Hoodies",
      "level": 100,
      "status": "IN_STOCK"
    }
  ]
}
```

### Inventory rules

`status` and `level` are calculated from quantity every time a product is
created, updated, ordered, or restocked:

| Quantity | Status | Level |
| --- | --- | --- |
| `0` | `OUT_OF_STOCK` | `0` |
| `1`–`5` | `CRITICAL` | `10` |
| `6`–`10` | `LOW` | `40` |
| `> 10` | `IN_STOCK` | `100` |

Note: the inventory dashboard counts `LOW` and `CRITICAL` separately; the
`lowStock` stat counts `LOW`, and `outOfStock` counts `OUT_OF_STOCK`.

---

## 10. Customers

### `GET /api/customers` — admin

Builds customer analytics from users with the `customer` role and their orders:

```json
[
  {
    "id": "user-uuid",
    "customerName": "Jane Doe",
    "email": "jane@example.com",
    "numberOfOrders": 5,
    "totalSpent": 750,
    "lastOrder": "2026-12-01T10:00:00.000Z",
    "status": "ACTIVE"
  }
]
```

A customer is `ACTIVE` when their last order is within the last 30 days,
otherwise `INACTIVE`.

---

## 11. Payments

Payments use Paystack and are tied to an order.

### `POST /api/payments/initialize` — authenticated

```json
{
  "orderId": "order-uuid",
  "email": "jane@example.com"
}
```

- The order must exist and still be `PENDING`.
- The amount is sent to Paystack in kobo (`totalAmount * 100`).
- A `Payment` row is created with status `PENDING`.
- Returns the Paystack authorization URL to redirect the customer to.

```json
{
  "authorizationUrl": "https://checkout.paystack.com/...",
  "reference": "CF-<orderId>-<timestamp>"
}
```

### `GET /api/payments/verify/:reference` — authenticated

Verifies the transaction with Paystack, updates the payment to `SUCCESS` or
`FAILED`, and marks the order `PAID` on success.

```json
{ "status": "SUCCESS", "orderId": "order-uuid" }
```

### `POST /api/payments/webhook` — public

Paystack calls this endpoint. It reads the raw body, validates the
`x-paystack-signature` HMAC-SHA512 signature, and on `charge.success` verifies
the referenced payment. Always responds `200` quickly so Paystack does not
retry.

Configure the webhook in the Paystack dashboard as
`https://<your-api-domain>/api/payments/webhook`.

---

## 12. Business rules

- Passwords are hashed with bcrypt (10 rounds) and never returned.
- JWTs expire after 1 hour and are stored only in the httpOnly cookie.
- Registration always creates a `customer`; admins come from the seed script.
- Product SKUs are unique and generated automatically.
- Orders and payments are transactional; stock is deducted at order creation.
- Order total is calculated server-side from product prices, never trusted from
  the client.
- Cart and order operations reject quantities above available stock.
- Deleting a category cascades to its products; deleting an order cascades to
  its items and payments.
- A product can only be paid for while its order is `PENDING`.
- Admin-only routes: product/category writes, inventory, all orders, order
  deletion, and customers.

---

## 13. Endpoint index

| Method | Path | Access |
| --- | --- | --- |
| GET | `/api/health` | Public |
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/logout` | Authenticated |
| GET | `/api/categories` | Authenticated |
| GET | `/api/categories/:id` | Authenticated |
| POST | `/api/categories` | Admin |
| PATCH | `/api/categories/:id` | Admin |
| DELETE | `/api/categories/:id` | Admin |
| GET | `/api/products` | Authenticated |
| GET | `/api/products/:id` | Authenticated |
| POST | `/api/products` | Admin |
| POST | `/api/products/:productId/images` | Admin |
| PATCH | `/api/products/:id` | Admin |
| DELETE | `/api/products/:id` | Admin |
| GET | `/api/cart` | Authenticated |
| POST | `/api/cart` | Authenticated |
| PATCH | `/api/cart/items/:id` | Authenticated |
| DELETE | `/api/cart/items/:id` | Authenticated |
| DELETE | `/api/cart/clear` | Authenticated |
| POST | `/api/orders` | Authenticated |
| GET | `/api/orders` | Admin |
| GET | `/api/orders/stats` | Admin |
| GET | `/api/orders/user` | Authenticated |
| GET | `/api/orders/:id` | Authenticated |
| DELETE | `/api/orders/:id` | Admin |
| GET | `/api/inventory` | Admin |
| GET | `/api/customers` | Admin |
| POST | `/api/payments/initialize` | Authenticated |
| GET | `/api/payments/verify/:reference` | Authenticated |
| POST | `/api/payments/webhook` | Public (Paystack) |

---

## 14. Error handling

Validation errors from Zod are converted to `400` with the first issue message.
Custom exceptions map to their status codes:

| Exception | Status |
| --- | --- |
| `BadRequestException` | `400` |
| `UnauthorizedException` | `401` |
| `ForbiddenException` | `403` |
| `NotFoundException` | `404` |
| `ConflictException` | `409` |
| `InternalServerException` | `500` |

Unexpected errors are caught by the global error handler and returned as `500`
without leaking stack traces.
