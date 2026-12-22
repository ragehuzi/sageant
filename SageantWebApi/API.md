# Sageant API

Last updated: 7 Dec 2026. 67 endpoints. This file lists what the code does today (read from `Controllers/` and `Integrations/`).

- **Local:** `https://localhost:7232` or `http://localhost:5131` (Swagger UI: `/sageant`, Development only)
- **Azure:** `https://sageant-api-gfeyeddhhsbcdvcr.eastasia-01.azurewebsites.net`
- **Base path for every route below:** `/api/sageant`
- JSON field names are camelCase. Dates are UTC (ISO 8601).

---

## Index

Auth column: **none** = open, **org** = organisation token, **user** = team-member token, **org/user** = either token.

> **For Claude Code:** this file is a summary. If you are unsure about, or have an issue with, the current behaviour of an endpoint, open the controller listed under its group below and read the full code there. The code is the source of truth, and this file must be updated whenever the code changes.

### Organisation
Code: [Controllers/OrganisationController.cs](Controllers/OrganisationController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 1 | POST | [/organisation/signup](#org-signup) | none | Create a new organisation (optional logo) |
| 2 | POST | [/organisation/login](#org-login) | none | Organisation login, returns token |
| 3 | GET | [/organisation/list](#org-list) | none | List organisations for the sign-in dropdown |
| 4 | GET | [/organisation/me](#org-me) | org | Get the signed-in organisation |
| 5 | PATCH | [/organisation/{id}](#org-patch) | org | Update the organisation (only fields sent) |

### Users
Code: [Controllers/UsersController.cs](Controllers/UsersController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 6 | POST | [/users/login](#user-login) | none | Team-member login, returns token, user and org |
| 7 | GET | [/users/me](#user-me) | user | Get the signed-in team member and org |
| 8 | GET | [/users](#user-list) | org | List all users of the org |
| 9 | GET | [/users/{id}](#user-get) | org | Get one user |
| 10 | POST | [/users](#user-create) | org | Create a user |
| 11 | PATCH | [/users/{id}](#user-patch) | org | Update a user (only fields sent) |
| 12 | DELETE | [/users/{id}](#user-delete) | org | Deactivate a user (row is kept) |
| 13 | POST | [/users/{id}/photo](#user-photo-upload) | org | Upload or replace a profile photo |
| 14 | DELETE | [/users/{id}/photo](#user-photo-delete) | org | Remove a profile photo |

### Roles
Code: [Controllers/RolesController.cs](Controllers/RolesController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 15 | GET | [/roles](#role-list) | org | List roles with user counts |
| 16 | GET | [/roles/{id}](#role-get) | org, or user for own role | Get one role with its permissions |
| 17 | POST | [/roles](#role-create) | org | Create a role |
| 18 | PATCH | [/roles/{id}](#role-patch) | org | Rename a role |
| 19 | DELETE | [/roles/{id}](#role-delete) | org | Delete a role |
| 20 | GET | [/roles/{id}/permissions](#role-perms-get) | org, or user for own role | List a role's permissions |
| 21 | PUT | [/roles/{id}/permissions](#role-perms-put) | org | Replace a role's whole permission list |

### Permissions
Code: [Controllers/PermissionsController.cs](Controllers/PermissionsController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 22 | GET | [/permissions](#perm-list) | org/user | List all permissions (shared by all orgs) |
| 23 | GET | [/permissions/{id}](#perm-get) | org/user | Get one permission |
| 24 | POST | [/permissions](#perm-create) | org | Create a permission |
| 25 | PATCH | [/permissions/{id}](#perm-patch) | org | Update a permission |
| 26 | DELETE | [/permissions/{id}](#perm-delete) | org | Delete a permission |

### Categories
Code: [Controllers/CategoriesController.cs](Controllers/CategoriesController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 27 | GET | [/categories](#cat-list) | org/user | List all categories (flat list) |
| 28 | POST | [/categories](#cat-create) | org | Create a category |
| 29 | PATCH | [/categories/{id}](#cat-patch) | org | Rename or move a category |
| 30 | DELETE | [/categories/{id}](#cat-delete) | org | Delete a category and its sub-categories |

### Products
Code: [Controllers/ProductsController.cs](Controllers/ProductsController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 31 | GET | [/products](#prod-list) | org/user | List products with filters, paging, sorting, variants and stock |
| 32 | POST | [/products](#prod-create) | org | Create a product |
| 33 | PATCH | [/products/{id}](#prod-patch) | org | Update a product (only fields sent) |
| 34 | DELETE | [/products/{id}](#prod-delete) | org | Delete a product and its images |

### Variants
Code: [Controllers/VariantsController.cs](Controllers/VariantsController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 35 | POST | [/products/{productId}/variants](#var-create) | org | Create a variant of a product |
| 36 | PATCH | [/variants/{id}](#var-patch) | org | Update a variant (only fields sent) |
| 37 | DELETE | [/variants/{id}](#var-delete) | org | Delete a variant |

### Product images
Code: [Controllers/ProductImagesController.cs](Controllers/ProductImagesController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 38 | POST | [/products/{productId}/images](#img-upload) | org | Upload an image of a product or one of its variants |
| 39 | PATCH | [/images/{id}](#img-patch) | org | Change primary flag or sort order |
| 40 | DELETE | [/images/{id}](#img-delete) | org | Delete an image (file too) |
| 41 | GET | [/products/{productId}/images](#img-list) | org/user | List all images of a product and its variants |

### Orders
Code: [Controllers/OrdersController.cs](Controllers/OrdersController.cs)

Permissions are not set up yet, so every order and order-item endpoint works with an **org or user** token (both read and write).

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 42 | GET | [/orders](#ord-list) | org/user | List orders with filters and paging |
| 43 | GET | [/orders/{id}](#ord-get) | org/user | Get one order with customer and items |
| 44 | POST | [/orders](#ord-create) | org/user | Create an order with its items |
| 45 | PATCH | [/orders/{id}](#ord-patch) | org/user | Update an order (only fields sent) |
| 46 | DELETE | [/orders/{id}](#ord-delete) | org/user | Delete a PENDING or CANCELLED order and its items |

### Order items
Code: [Controllers/OrderItemsController.cs](Controllers/OrderItemsController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 47 | GET | [/orders/{orderId}/items](#oi-list) | org/user | List the items of an order |
| 48 | GET | [/order-items/{id}](#oi-get) | org/user | Get one order item |
| 49 | POST | [/orders/{orderId}/items](#oi-create) | org/user | Add an item to an order |
| 50 | PATCH | [/order-items/{id}](#oi-patch) | org/user | Update an item (only fields sent) |
| 51 | DELETE | [/order-items/{id}](#oi-delete) | org/user | Remove an item from an order |

### Shopify integration
Code: [Controllers/ShopifyIntegrationController.cs](Controllers/ShopifyIntegrationController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 52 | GET | [/shopify-integration](#shop-get) | org | Get the org's Shopify connection |
| 53 | POST | [/shopify-integration](#shop-create) | org | Connect a Shopify store (one per org) |
| 54 | PATCH | [/shopify-integration](#shop-patch) | org | Update the connection (only fields sent) |

### Inventory
Code: [Controllers/InventoryController.cs](Controllers/InventoryController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 55 | PATCH | [/variants/{variantId}/stock](#inv-patch) | org | Set stock of a variant (creates the row if missing) |

### Customers
Code: [Controllers/CustomersController.cs](Controllers/CustomersController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 56 | GET | [/customers](#cus-list) | org/user | List customers (search, paging) |
| 57 | GET | [/customers/{id}](#cus-get) | org/user | Get one customer |
| 58 | POST | [/customers](#cus-create) | org/user | Create a customer |
| 59 | PATCH | [/customers/{id}](#cus-patch) | org/user | Update a customer (only fields sent) |
| 60 | DELETE | [/customers/{id}](#cus-delete) | org/user | Delete a customer with no orders |

### Shopify (connect and orders)
Code: [Integrations/Shopify/ShopifyController.cs](Integrations/Shopify/ShopifyController.cs), Shopify calls in [Integrations/Shopify/ShopifyClient.cs](Integrations/Shopify/ShopifyClient.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 61 | POST | [/shopify/connect](#shopify-connect) | org | Test the store's keys with Shopify, then save them |
| 62 | GET | [/shopify/status](#shopify-status) | org | Is a store connected (domain and status only) |
| 63 | GET | [/shopify/orders](#shopify-orders) | org | Latest 20 orders, read live from Shopify |
| 64 | DELETE | [/shopify/disconnect](#shopify-disconnect) | org | Delete the connection and its cached token |

### Notifications
Code: [Controllers/NotificationsController.cs](Controllers/NotificationsController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 65 | GET | [/notifications](#not-list) | org/user | List notifications, newest first |
| 66 | POST | [/notifications](#not-create) | org/user | Create a notification |

### Files (images)
Code: [Controllers/FilesController.cs](Controllers/FilesController.cs)

| # | Method | Route | Auth | What it does |
|---|---|---|---|---|
| 67 | GET | [/files/{id}](#file-get) | none | Download an image saved in the database |

---

## Common rules

### Tokens
- Send `Authorization: Bearer <token>` on every call that is not **none**.
- A token lasts 24 hours (`Jwt:ExpiryMinutes`, default 1440). There is no refresh token: log in again.
- **Org token** (from `/organisation/login`): claims `kind=org`, `org_id`, `name`.
- **User token** (from `/users/login`): claims `kind=user`, `org_id`, `user_id`, `role_id`, `name`.
- Every query is filtered by the `org_id` inside the token. The org id is never taken from the request body (except at user login, to pick the org).
- A token from Azure does not work locally, and the other way round, because the signing keys differ.

### What each token can call

| Token | Allowed |
|---|---|
| none | #1, #2, #3, #6 |
| org | everything, except `/users/me` (#7) |
| user | `/users/me` (#7), `/permissions` (#22, #23), `/categories` GET (#27), `/products` GET (#31), `/products/{productId}/images` GET (#41), all order and order-item endpoints (#42 to #51), and `/roles/{id}` + `/roles/{id}/permissions` (#16, #20) only for the user's own current role |

Permission codes are stored but **not checked yet**. A team member's token can only read, as listed above.

### Error responses

| Status | When | Body |
|---|---|---|
| 400 | Invalid input | Validation errors: `{ "type": "...", "title": "One or more validation errors occurred.", "status": 400, "errors": { "Email": ["The Email field is not a valid e-mail address."] }, "traceId": "..." }`. Rule errors: `{ "message": "..." }` |
| 401 | No token, bad or expired token, or wrong login | no body, or `{ "message": "..." }` for login |
| 403 | A user token on an org-only route, or a token for another org's id | no body |
| 404 | Row not found in your org | `{ "message": "... not found." }` |
| 409 | Duplicate or blocked by related data | `{ "message": "..." }` |
| 502 | Shopify could not be reached / refused the request | `{ "message": "..." }` |

### Images
- Images are stored in the Postgres table `image_files` (no Azure needed). The owner row keeps the file id as text in `...StorageKey` (a GUID like `4e5e03cc-5f84-4e10-bb0a-9bd2d2f4d9d1`).
- Responses also carry a `...Url` link such as `/api/sageant/files/<id>` (see #67). It is open (no token needed), never expires, and is `null` when there is no image or the key is an old Azure path that was never moved.
- Allowed image types: png, jpg, jpeg, webp. Max size 2 MB. Send them as `multipart/form-data` (Postman: Body, form-data, set the key type to File).

### PATCH rules
- Send only the fields to change. Fields left out stay the same.
- To clear an optional value, use the flag named in each endpoint (for example `removeWebsite`).
- Sending nothing to change gives `400 "Nothing to update."`.

---

# Endpoint details

## Organisation

<a id="org-signup"></a>
### 1. POST /organisation/signup

Create a new organisation. No token needed. No token is returned: the org must log in after.

**Body** (`multipart/form-data`)

| Field | Type | Required | Rule |
|---|---|---|---|
| email | text | yes | valid email, max 150, saved trimmed and in lower case, unique |
| password | text | yes | 8 to 100 characters |
| name | text | yes | max 150 |
| website | text | no | valid URL, max 255 |
| logo | file | no | png, jpg or webp, max 2 MB |

**Response `201`**
```json
{
  "orgId": 3,
  "name": "Computer Zone",
  "website": "https://czone.example.com",
  "logoStorageKey": "4e5e03cc-5f84-4e10-bb0a-9bd2d2f4d9d1",
  "currency": "PKR",
  "timezone": "Asia/Karachi",
  "message": null
}
```
- If the logo cannot be saved, the account is still created. `logoStorageKey` is `null` and `message` says so.
- Currency (`PKR`) and timezone (`Asia/Karachi`) come from database defaults.

**Errors:** `400` bad input or bad logo, `409` `"Email already registered."`

---

<a id="org-login"></a>
### 2. POST /organisation/login

**Body** (JSON)
```json
{ "email": "shop@example.com", "password": "12345678" }
```
Email matching ignores upper and lower case.

**Response `200`**
```json
{
  "orgId": 3,
  "name": "Computer Zone",
  "logoStorageKey": "4e5e03cc-5f84-4e10-bb0a-9bd2d2f4d9d1",
  "logoUrl": "/api/sageant/files/4e5e03cc-5f84-4e10-bb0a-9bd2d2f4d9d1",
  "currency": "PKR",
  "timezone": "Asia/Karachi",
  "token": "eyJhbGciOi...",
  "expiresAt": "2026-12-06T10:00:00Z"
}
```

**Errors:** `400` bad email format, `401` `{ "message": "Invalid email or password." }`

---

<a id="org-list"></a>
### 3. GET /organisation/list

Open to anyone: it fills the Organisation dropdown before sign-in. Anyone who calls it can see every org's name and logo.

**Response `200`**
```json
[
  { "orgId": 1, "name": "Computer Zone", "logoUrl": "https://...?sv=...&sig=..." },
  { "orgId": 2, "name": "Demo Shop", "logoUrl": null }
]
```
Sorted by name.

---

<a id="org-me"></a>
### 4. GET /organisation/me

**Token:** org. A user token gets `403`.

**Response `200`**
```json
{
  "orgId": 3,
  "name": "Computer Zone",
  "logoStorageKey": "4e5e03cc-5f84-4e10-bb0a-9bd2d2f4d9d1",
  "logoUrl": "https://...?sv=...&sig=...",
  "currency": "PKR",
  "timezone": "Asia/Karachi"
}
```

**Errors:** `401`, `403`

---

<a id="org-patch"></a>
### 5. PATCH /organisation/{id}

**Token:** org. The `{id}` must equal the `org_id` in the token, otherwise `403`.

**Body** (`multipart/form-data`): send only the fields to change.

| Field | Type | Rule |
|---|---|---|
| name | text | max 150, cannot be empty |
| email | text | valid, max 150, unique. **Needs currentPassword** |
| password | text | 8 to 100 characters. **Needs currentPassword** |
| currentPassword | text | only needed when changing email or password |
| website | text | valid URL, max 255 |
| removeWebsite | bool | `true` clears the website. Not together with `website` |
| logo | file | png, jpg or webp, max 2 MB. Not together with `removeLogo` |
| removeLogo | bool | `true` clears the logo |
| timezone | text | a real IANA name, for example `Asia/Karachi` |
| currency | text | 3 letters, for example `PKR`. Saved in upper case |

**Response `200`**
```json
{
  "orgId": 3,
  "name": "Computer Zone",
  "email": "czone@gmail.com",
  "website": "https://czone.example.com",
  "logoStorageKey": "9a1b2c3d-0000-4000-8000-123456789abc",
  "logoUrl": "https://...?sv=...&sig=...",
  "currency": "PKR",
  "timezone": "Asia/Karachi"
}
```
- A new logo gets a new file name. The old file is deleted only after the save works.
- The token keeps the old `name` until the next login. Old tokens stay valid after a password change until they expire.

**Errors:** `400` bad input / nothing to update / wrong or missing `currentPassword`, `401`, `403` id is not your org, `404`, `409` email taken

---

## Users

A user object, used in the responses below:
```json
{
  "userId": 5,
  "fullName": "Ali Khan",
  "email": "ali@shop.com",
  "phone": "+923001234567",
  "roleId": 2,
  "roleName": "Manager",
  "profileImageStorageKey": "2c7d1e90-0000-4000-8000-abcdefabcdef",
  "profileImageUrl": "https://...?sv=...&sig=...",
  "isActive": true,
  "lastLoginAt": "2026-12-05T08:30:00Z",
  "createdAt": "2026-12-01T09:00:00Z"
}
```
The password hash is never returned.

<a id="user-login"></a>
### 6. POST /users/login

**Body** (JSON)
```json
{ "orgId": 3, "email": "ali@shop.com", "password": "12345678" }
```
The `orgId` comes from the dropdown (#3). Email ignores upper and lower case. A deactivated user cannot log in. A successful login sets `lastLoginAt`.

**Response `200`**
```json
{
  "user": { "...": "user object" },
  "org": {
    "orgId": 3,
    "name": "Computer Zone",
    "logoUrl": "https://...?sv=...&sig=...",
    "currency": "PKR",
    "timezone": "Asia/Karachi"
  },
  "token": "eyJhbGciOi...",
  "expiresAt": "2026-12-06T10:00:00Z"
}
```
After login, call `GET /roles/{user.roleId}/permissions` (#20) with this token to get the user's permissions.

**Errors:** `400` bad input, `401` `{ "message": "Invalid organisation, email or password." }` (same message for a wrong org, email, password or a deactivated user)

---

<a id="user-me"></a>
### 7. GET /users/me

**Token:** user. An org token gets `403`.

**Response `200`:** `{ "user": { ... }, "org": { ... } }` (same shapes as login).

**Errors:** `401` (also when the user was deactivated), `403`

---

<a id="user-list"></a>
### 8. GET /users

**Token:** org. Lists active and deactivated users, sorted by name.

**Response `200`:** an array of user objects.

---

<a id="user-get"></a>
### 9. GET /users/{id}

**Token:** org.

**Response `200`:** one user object. **Errors:** `404`

---

<a id="user-create"></a>
### 10. POST /users

**Token:** org.

**Body** (JSON)
```json
{
  "fullName": "Ali Khan",
  "email": "ali@shop.com",
  "password": "12345678",
  "roleId": 2,
  "phone": "+923001234567"
}
```

| Field | Required | Rule |
|---|---|---|
| fullName | yes | max 150, cannot be empty |
| email | yes | valid, max 150, saved in lower case, **unique across all organisations** |
| password | yes | 8 to 100 characters |
| roleId | yes | must be a role of your org |
| phone | no | max 20, digits, `+`, `-`, spaces and brackets only |

**Response `201`:** the user object.

**Errors:** `400` bad input or `"Role not found in this organisation."`, `409` `"Email already registered."`

---

<a id="user-patch"></a>
### 11. PATCH /users/{id}

**Token:** org. Send only the fields to change.

**Body** (JSON)

| Field | Rule |
|---|---|
| fullName | max 150, cannot be empty |
| email | valid, max 150, unique across all orgs |
| phone | max 20. An empty string `""` clears it |
| password | 8 to 100 characters. The org sets it, no old password needed |
| roleId | must be a role of your org |
| isActive | `true` or `false` |

**Response `200`:** the user object.

**Errors:** `400` bad input or nothing to update, `404`, `409` email taken

---

<a id="user-delete"></a>
### 12. DELETE /users/{id}

**Token:** org. Does not remove the row. It sets `isActive` to `false`.

**Response `204`** (no body). **Errors:** `404`

---

<a id="user-photo-upload"></a>
### 13. POST /users/{id}/photo

**Token:** org.

**Body** (`multipart/form-data`): one file in the field `photo` (png, jpg or webp, max 2 MB).

**Response `200`:** the user object, with a fresh `profileImageUrl`. The old photo file is deleted after the save works.

**Errors:** `400` missing or bad photo, `404`

---

<a id="user-photo-delete"></a>
### 14. DELETE /users/{id}/photo

**Token:** org.

**Response `200`:** the user object, with `profileImageStorageKey` and `profileImageUrl` set to `null`. **Errors:** `404`

---

## Roles

<a id="role-list"></a>
### 15. GET /roles

**Token:** org.

**Response `200`**
```json
[
  { "roleId": 1, "roleName": "Owner", "isSystem": true, "createdAt": "2026-12-01T09:00:00Z", "userCount": 1 },
  { "roleId": 2, "roleName": "Manager", "isSystem": false, "createdAt": "2026-12-01T09:05:00Z", "userCount": 3 }
]
```
Sorted by name.

---

<a id="role-get"></a>
### 16. GET /roles/{id}

**Token:** org, or a user token for the user's **own current role** only (checked in the database; the user must be active). Any other role gives `403` for a user token.

**Response `200`**
```json
{
  "roleId": 2,
  "roleName": "Manager",
  "isSystem": false,
  "createdAt": "2026-12-01T09:05:00Z",
  "userCount": 3,
  "permissions": [
    { "permissionId": 1, "code": "order.view", "description": "View orders" }
  ]
}
```

**Errors:** `403`, `404`

---

<a id="role-create"></a>
### 17. POST /roles

**Token:** org.

**Body** (JSON): `{ "roleName": "Manager" }` (required, max 50).

**Response `201`:** `{ "roleId": 2, "roleName": "Manager", "isSystem": false, "createdAt": "..." }`. Roles made by the API are never system roles.

**Errors:** `400`, `409` `"A role with this name already exists."`

---

<a id="role-patch"></a>
### 18. PATCH /roles/{id}

**Token:** org.

**Body** (JSON): `{ "roleName": "Senior Manager" }` (required, max 50).

**Response `200`:** `{ "roleId", "roleName", "isSystem", "createdAt" }`

**Errors:** `400`, `404`, `409` name taken, or `"A system role cannot be changed."`

---

<a id="role-delete"></a>
### 19. DELETE /roles/{id}

**Token:** org. The role's permission links are removed by the database.

**Response `204`**

**Errors:** `404`, `409` for a system role, or `"Move this role's users to another role first."` when users still have it

---

<a id="role-perms-get"></a>
### 20. GET /roles/{id}/permissions

**Token:** org, or a user token for the user's own current role only (same rule as #16).

**Response `200`**
```json
[
  { "permissionId": 1, "code": "order.view", "description": "View orders" },
  { "permissionId": 4, "code": "stock.edit", "description": null }
]
```
Sorted by code.

**Errors:** `403`, `404`

---

<a id="role-perms-put"></a>
### 21. PUT /roles/{id}/permissions

**Token:** org. Replaces the whole list in one save.

**Body** (JSON): `{ "permissionIds": [1, 4, 7] }`. An empty list `[]` removes all permissions.

**Response `200`:** the new list, in the same shape as #20.

**Errors:** `400` `"One or more permission ids do not exist."`, `404`, `409` for a system role

---

## Permissions

Permissions are one shared list for **all** organisations. Any org token can create, rename or delete them.

<a id="perm-list"></a>
### 22. GET /permissions

**Token:** org or user.

**Response `200`:** `[ { "permissionId": 1, "code": "order.view", "description": "View orders" } ]`, sorted by code.

---

<a id="perm-get"></a>
### 23. GET /permissions/{id}

**Token:** org or user.

**Response `200`:** `{ "permissionId", "code", "description" }`. **Errors:** `404`

---

<a id="perm-create"></a>
### 24. POST /permissions

**Token:** org.

**Body** (JSON)
```json
{ "code": "order.edit", "description": "Edit orders" }
```

| Field | Required | Rule |
|---|---|---|
| code | yes | max 50, starts with a letter, then letters, numbers, `_` or `.`. Saved in lower case, unique |
| description | no | max 200 |

**Response `201`:** `{ "permissionId", "code", "description" }`

**Errors:** `400`, `409` `"This permission code already exists."`

---

<a id="perm-patch"></a>
### 25. PATCH /permissions/{id}

**Token:** org.

**Body** (JSON): send `code` and/or `description`. An empty `description` clears it.

**Response `200`:** `{ "permissionId", "code", "description" }`

**Errors:** `400` bad input or nothing to update, `404`, `409` code taken

---

<a id="perm-delete"></a>
### 26. DELETE /permissions/{id}

**Token:** org.

**Response `204`**

**Errors:** `404`, `409` while any role still has this permission

---

## Categories

<a id="cat-list"></a>
### 27. GET /categories

**Token:** org or user. A flat list. The frontend builds the tree from `parentCategoryId`.

**Response `200`**
```json
[
  { "categoryId": 1, "categoryName": "Shoes", "parentCategoryId": null, "productCount": 4, "createdAt": "2026-12-02T10:00:00Z" },
  { "categoryId": 2, "categoryName": "Sneakers", "parentCategoryId": 1, "productCount": 2, "createdAt": "2026-12-02T10:05:00Z" }
]
```
Sorted by name. `productCount` counts only the products directly in that category.

---

<a id="cat-create"></a>
### 28. POST /categories

**Token:** org.

**Body** (JSON)
```json
{ "categoryName": "Sneakers", "parentCategoryId": 1 }
```

| Field | Required | Rule |
|---|---|---|
| categoryName | yes | max 100, cannot be empty |
| parentCategoryId | no | must be a category of your org. Leave out for a top-level category |

A name must be unique among categories with the same parent, ignoring upper and lower case.

**Response `201`:** `{ "categoryId", "categoryName", "parentCategoryId", "productCount": 0, "createdAt" }`

**Errors:** `400` bad input or `"Parent category not found in this organisation."`, `409` `"A category with this name already exists here."`

---

<a id="cat-patch"></a>
### 29. PATCH /categories/{id}

**Token:** org. Send only the fields to change.

**Body** (JSON)

| Field | Rule |
|---|---|
| categoryName | max 100, cannot be empty |
| parentCategoryId | move under this category. It cannot be the category itself or one of its own sub-categories |
| removeParent | `true` moves it to the top level. Not together with `parentCategoryId` |

**Response `200`:** `{ "categoryId", "categoryName", "parentCategoryId", "productCount", "createdAt" }`

**Errors:** `400` (bad input, nothing to update, parent not found, or a loop such as `"A category cannot be moved under itself or its own sub-category."`), `404`, `409` name taken

---

<a id="cat-delete"></a>
### 30. DELETE /categories/{id}

**Token:** org. Deletes the category **and all its sub-categories** in one save. This cannot be undone, so the frontend should ask the user to confirm.

**Response `204`**

**Errors:** `404`, `409` `"N product(s) still use this category or its sub-categories. Move them first."` (nothing is deleted)

---

## Products

<a id="prod-list"></a>
### 31. GET /products

**Token:** org or user. Always limited to the org in the token. All filters are combined with AND. Every query parameter is optional.

**Query parameters**

| Param | Rule |
|---|---|
| search | Case-insensitive text. Matches the product title or any of its variant SKUs |
| categoryId | Only products in this category (not its sub-categories) |
| status | `ACTIVE` (default), `DRAFT` or `ARCHIVED`. Case-insensitive |
| sku | Exact SKU of a variant |
| minPrice, maxPrice | Variant price range, both ends included |
| inStock | `true` = variants with available stock above 0 |
| outOfStock | `true` = variants with available 0 or no inventory row |
| page | 1 or more. Default 1 |
| pageSize | 1 to 50. Default 20 |
| sortBy | `title` (default), `price` or `createdAt`. `price` uses the product's lowest variant price over all its variants |
| sortDir | `asc` (default) or `desc` |

- With `sku`, `minPrice`, `maxPrice`, `inStock` or `outOfStock`, a product is listed only if it has a matching variant, and only the matching variants are returned.
- Without those filters, all variants are returned. A product with no variants is listed with `"variants": []`.
- `search` only picks which products are listed. It does not hide variants.
- There is no low-stock filter yet (no threshold column in the database).

**Example:** `GET /products?search=shoe&inStock=true&sortBy=price&sortDir=desc&page=1&pageSize=20`

**Response `200`**
```json
{
  "page": 1,
  "pageSize": 20,
  "totalCount": 42,
  "items": [
    {
      "productId": 7,
      "title": "Running Shoe",
      "description": "Light shoe",
      "status": "ACTIVE",
      "categoryId": 2,
      "specifications": { "brand": "X", "warranty": "1 year" },
      "createdAt": "2026-12-02T10:00:00Z",
      "images": [
        { "imageId": 3, "imageUrl": "https://...", "isPrimary": true, "sortOrder": 0 }
      ],
      "variants": [
        {
          "variantId": 12,
          "sku": "SHOE-42-BLK",
          "title": "Size 42 Black",
          "price": 4500.00,
          "attributes": { "size": "42", "color": "black" },
          "stock": { "onHand": 10, "reserved": 2, "available": 8 },
          "images": [
            { "imageId": 4, "imageUrl": "https://...", "isPrimary": true, "sortOrder": 0 }
          ]
        }
      ]
    }
  ]
}
```
`specifications` (product) and `attributes` (variant) are the JSON objects saved with #32 and #35 (`{}` when empty). `images` (on the product) are the product's own images; `images` (on a variant) are that variant's images. Both are sorted by `sortOrder`, and `imageUrl` is the open file link (`/api/sageant/files/<id>`). `totalCount` is the number of matching products before paging. A variant with no inventory row shows `onHand`, `reserved` and `available` as 0.

**Errors:** `400` `{ "message": "..." }` for a bad `status`, `sortBy` or `sortDir`, `page` below 1, or `pageSize` below 1 or above 50. `401` no or bad token.

---

<a id="prod-create"></a>
### 32. POST /products

**Token:** org.

**Body** (JSON)
```json
{ "title": "Running Shoe", "description": "Light shoe", "categoryId": 2, "status": "DRAFT", "specifications": { "brand": "X" } }
```

| Field | Required | Rule |
|---|---|---|
| title | yes | max 255, cannot be empty |
| description | no | text |
| categoryId | no | must be a category of your org |
| status | no | `ACTIVE` (default), `DRAFT` or `ARCHIVED` |
| specifications | no | a JSON object. Default `{}` |

**Response `201`:** `{ "productId", "title", "description", "status", "categoryId", "specifications": {...}, "createdAt", "updatedAt" }`

**Errors:** `400` (bad input, bad status, specifications not an object, `"Category not found in this organisation."`)

---

<a id="prod-patch"></a>
### 33. PATCH /products/{id}

**Token:** org. Send only the fields to change.

**Body** (JSON)

| Field | Rule |
|---|---|
| title | max 255, cannot be empty |
| description | text |
| categoryId | must be a category of your org |
| status | `ACTIVE`, `DRAFT` or `ARCHIVED` |
| specifications | a JSON object. Replaces the whole object |
| removeDescription | `true` clears the description. Not together with `description` |
| removeCategory | `true` removes the category. Not together with `categoryId` |

**Response `200`:** same shape as #32.

**Errors:** `400` (bad input, nothing to update, category not found), `404`

---

<a id="prod-delete"></a>
### 34. DELETE /products/{id}

**Token:** org. Deletes the product and its images (the files too). This cannot be undone.

**Response `204`**

**Errors:** `404`, `409` `"This product still has N variant(s). Delete them first."` (nothing is deleted)

---

## Variants

<a id="var-create"></a>
### 35. POST /products/{productId}/variants

**Token:** org.

**Body** (JSON)
```json
{ "sku": "SHOE-42-BLK", "title": "Size 42 Black", "price": 4500, "attributes": { "size": "42", "color": "black" } }
```

| Field | Required | Rule |
|---|---|---|
| sku | yes | max 100, unique inside your org (exact match) |
| title | no | max 255 |
| price | yes | 0 or more, up to 2 decimals |
| attributes | no | a JSON object. Default `{}` |

No stock row is created. Stock is not handled by this endpoint.

**Response `201`:** `{ "variantId", "productId", "sku", "title", "price", "attributes": {...}, "createdAt", "updatedAt" }`

**Errors:** `400`, `404` product not found, `409` `"This SKU already exists in your organisation."`

---

<a id="var-patch"></a>
### 36. PATCH /variants/{id}

**Token:** org. Send only the fields to change.

**Body** (JSON)

| Field | Rule |
|---|---|
| sku | max 100, unique inside your org |
| title | max 255 |
| price | 0 or more |
| attributes | a JSON object. Replaces the whole object |
| removeTitle | `true` clears the title. Not together with `title` |

**Response `200`:** same shape as #35.

**Errors:** `400` (bad input, nothing to update), `404`, `409` SKU taken

---

<a id="var-delete"></a>
### 37. DELETE /variants/{id}

**Token:** org.

**Response `204`**

**Errors:** `404`, `409` `"This variant has a stock record, so it cannot be deleted."` or `"This variant still has N image(s). Delete them first."`

---

## Product images

Images use the same storage rules as in **Common rules → Images** (png, jpg, jpeg, webp, max 2 MB, stored in the database, open file link).

<a id="img-upload"></a>
### 38. POST /products/{productId}/images

**Token:** org. One image per call.

**Body** (`multipart/form-data`)

| Field | Required | Rule |
|---|---|---|
| file | yes | the image file |
| variantId | no | the image belongs to this variant. It must be a variant of this product. Leave out for a product image |
| isPrimary | no | `true` makes it primary and un-sets the old primary of the same group |
| sortOrder | no | 0 or more. Default 0 |

A group is the product images (no variant), or the images of one variant. The first image of a group is always primary.

**Response `201`:** `{ "imageId", "productId", "variantId", "storageKey", "imageUrl", "isPrimary", "sortOrder", "createdAt" }`

**Errors:** `400` (no file, wrong type or size, variant not in this product, bad sortOrder), `404` product not found

---

<a id="img-patch"></a>
### 39. PATCH /images/{id}

**Token:** org. Send only the fields to change.

**Body** (JSON): `{ "isPrimary": true, "sortOrder": 1 }`. `isPrimary: true` un-sets the other images of the same group.

**Response `200`:** same shape as #38.

**Errors:** `400` (nothing to update, bad sortOrder), `404`

---

<a id="img-delete"></a>
### 40. DELETE /images/{id}

**Token:** org. Deletes the row and the file. If it was the primary image, the other image of the same group with the lowest `sortOrder` (then lowest `imageId`) becomes primary.

**Response `204`**

**Errors:** `404`

---

<a id="img-list"></a>
### 41. GET /products/{productId}/images

**Token:** org or user. Returns the product's own images (`variantId` is `null`) and the images of all its variants, ordered by variant, then `sortOrder`.

**Response `200`**
```json
[
  { "imageId": 3, "productId": 7, "variantId": null, "storageKey": "7f5f94d2-972f-42b5-83ec-f9efb46a7930", "imageUrl": "/api/sageant/files/7f5f94d2-972f-42b5-83ec-f9efb46a7930", "isPrimary": true, "sortOrder": 0, "createdAt": "2026-12-02T10:00:00Z" }
]
```

**Errors:** `404` product not found

---

## Orders

Rules for all order endpoints:
- Token: **org or user** (permissions are not set up yet). Always limited to the org in the token.
- **Totals are calculated by the server**, the client cannot send them: `subtotal` = sum of the item line totals, `total` = `subtotal + shippingTotal + taxTotal - discountTotal`. They are recalculated when items or `shippingTotal`, `taxTotal`, `discountTotal` change. A total below 0 gives `400`.
- Orders **do not change stock** (no `inventory_levels` updates).
- `orderStatus`: `PENDING` (default), `CONFIRMED`, `SHORTAGE`, `CANCELLED`, `COMPLETED`. `paymentStatus`: `UNPAID` (default), `PARTIAL`, `PAID`, `REFUNDED`. `paymentMethod`: `COD`, `CARD`, `BANK_TRANSFER`, `WALLET`. Case-insensitive on input.
- `shopifyOrderId` is read-only here (Shopify sync fills it later).

<a id="ord-list"></a>
### 42. GET /orders

**Query (all optional):** `orderStatus`, `paymentStatus`, `customerId`, `page` (1 or more, default 1), `pageSize` (1 to 50, default 20). Newest first.

**Response `200`**
```json
{
  "page": 1, "pageSize": 20, "totalCount": 3,
  "items": [
    { "orderId": 5, "customerId": 2, "customerName": "Ali", "orderStatus": "PENDING", "paymentStatus": "UNPAID", "paymentMethod": "COD",
      "currency": "PKR", "total": 9000.00, "itemCount": 2, "placedAt": "2026-12-06T09:00:00Z", "createdAt": "2026-12-06T09:00:00Z" }
  ]
}
```

**Errors:** `400` bad status, `page` or `pageSize`

---

<a id="ord-get"></a>
### 43. GET /orders/{id}

**Response `200`** (same shape is returned by #44 and #45)
```json
{
  "orderId": 5, "customerId": 2,
  "customer": { "customerId": 2, "fullName": "Ali", "email": "ali@x.com", "phoneE164": "+923001234567" },
  "shopifyOrderId": null,
  "orderStatus": "PENDING", "paymentStatus": "UNPAID", "paymentMethod": "COD", "currency": "PKR",
  "subtotal": 9000.00, "shippingTotal": 200.00, "discountTotal": 0, "taxTotal": 0, "total": 9200.00,
  "shippingAddress": { "city": "Karachi" },
  "note": null, "placedAt": "2026-12-06T09:00:00Z", "createdAt": "...", "updatedAt": "...",
  "items": [
    { "orderItemId": 9, "orderId": 5, "variantId": 12, "sku": "SHOE-42-BLK", "title": "Running Shoe - Size 42 Black",
      "quantity": 2, "unitPrice": 4500.00, "discountTotal": 0, "lineTotal": 9000.00, "createdAt": "..." }
  ]
}
```
`customer` is `null` for a guest order.

**Errors:** `404`

---

<a id="ord-create"></a>
### 44. POST /orders

**Body** (JSON)
```json
{
  "customerId": 2, "paymentMethod": "COD", "shippingTotal": 200,
  "shippingAddress": { "city": "Karachi" }, "note": "Call first",
  "items": [ { "variantId": 12, "quantity": 2 }, { "title": "Gift wrap", "quantity": 1, "unitPrice": 200 } ]
}
```

| Field | Required | Rule |
|---|---|---|
| items | yes | at least one item (see item rules below) |
| customerId | no | must be a customer of your org. Leave out for a guest order |
| orderStatus, paymentStatus, paymentMethod | no | fixed words above |
| currency | no | 3 letters. Default is the organisation's currency |
| shippingTotal, discountTotal, taxTotal | no | 0 or more, default 0 |
| shippingAddress | no | a JSON object |
| note | no | text |
| placedAt | no | ISO date. Default is now |

**Item rules** (also used by #49):
- `quantity` is required, 1 or more.
- With `variantId` (a variant of your org): `sku`, `title` and `unitPrice` are copied from the variant when not sent. The copied title is `Product title - Variant title`. Values you send win.
- Without `variantId`: `title` and `unitPrice` are required.
- `discountTotal` (default 0) cannot be more than `quantity x unitPrice`.

The order and all its items are saved together, or nothing is saved.

**Response `201`:** the order (shape of #43).

**Errors:** `400` (bad input, bad status, customer or variant not found, missing title or unitPrice, discount too high, total below 0)

---

<a id="ord-patch"></a>
### 45. PATCH /orders/{id}

Send only the fields to change. Subtotal and total are recalculated.

| Field | Rule |
|---|---|
| orderStatus, paymentStatus, paymentMethod | fixed words above |
| customerId | must be a customer of your org |
| currency | 3 letters |
| shippingTotal, discountTotal, taxTotal | 0 or more |
| shippingAddress | a JSON object. Replaces the old one |
| note, placedAt | text / ISO date |
| removeCustomer, removePaymentMethod, removeShippingAddress, removeNote, removePlacedAt | `true` clears that value. Not together with the value itself |

**Response `200`:** the order (shape of #43).

**Errors:** `400` (bad input, nothing to update, customer not found, total below 0), `404`

---

<a id="ord-delete"></a>
### 46. DELETE /orders/{id}

Deletes the order and all its items. This cannot be undone.

**Response `204`**

**Errors:** `404`, `409` `"Only PENDING or CANCELLED orders can be deleted."`

---

## Order items

Items of a `COMPLETED` or `CANCELLED` order cannot be added, changed or removed (`409` `"Items of a COMPLETED or CANCELLED order cannot be changed."`). Every change also recalculates the order totals.

<a id="oi-list"></a>
### 47. GET /orders/{orderId}/items

**Response `200`:** array of items, oldest first: `{ "orderItemId", "orderId", "variantId", "sku", "title", "quantity", "unitPrice", "discountTotal", "lineTotal", "createdAt" }`

**Errors:** `404` order not found

---

<a id="oi-get"></a>
### 48. GET /order-items/{id}

**Response `200`:** one item (shape of #47).

**Errors:** `404`

---

<a id="oi-create"></a>
### 49. POST /orders/{orderId}/items

**Body** (JSON): one item, see **Item rules** in #44. Example: `{ "variantId": 12, "quantity": 2 }`

**Response `201`:** `{ "item": { ... }, "orderTotals": { "subtotal", "shippingTotal", "discountTotal", "taxTotal", "total" } }`

**Errors:** `400`, `404` order not found, `409` order locked

---

<a id="oi-patch"></a>
### 50. PATCH /order-items/{id}

Send only the fields to change. The variant of an item cannot be changed: delete the item and add a new one.

| Field | Rule |
|---|---|
| title | max 255, cannot be empty |
| sku | max 100 |
| quantity | 1 or more |
| unitPrice | 0 or more |
| discountTotal | 0 or more, cannot be more than `quantity x unitPrice` |
| removeSku | `true` clears the sku. Not together with `sku` |

**Response `200`:** `{ "item": { ... }, "orderTotals": { ... } }`

**Errors:** `400` (bad input, nothing to update, discount too high, total below 0), `404`, `409` order locked

---

<a id="oi-delete"></a>
### 51. DELETE /order-items/{id}

Removes the item and recalculates the order totals. The last item of an order can be removed (the order then has total from shipping, tax and discount only).

**Response `204`**

**Errors:** `404`, `409` order locked, or `"The order discount is more than the order amount."` when the new total would be below 0

---

## Shopify integration

One Shopify connection per organisation (`org_id` is unique), so there is no id in the route. Org token only. Only GET returns `clientId` and `clientSecret` (so the caller can fetch orders from Shopify); POST and PATCH do not. The secret is stored as plain text for now (no encryption yet).

<a id="shop-get"></a>
### 52. GET /shopify-integration

**Response `200`:** `{ "integrationId": 1, "shopDomain": "my-store.myshopify.com", "apiVersion": "2026-10", "clientId": "...", "clientSecret": "...", "status": "ACTIVE" }`

**Errors:** `404` no integration yet

---

<a id="shop-create"></a>
### 53. POST /shopify-integration

| Field | Rule |
|---|---|
| shopDomain | required, max 255, saved in lower case, unique across all orgs |
| clientId | required, max 255 |
| clientSecret | required |
| apiVersion | optional, max 10, default `2026-10` |
| status | optional, `ACTIVE` (default), `DISABLED` or `ERROR` |

**Response `201`:** same as GET but without `clientId` and `clientSecret`

**Errors:** `400`, `409` the org already has one (use PATCH), or the shop domain is used by another org

---

<a id="shop-patch"></a>
### 54. PATCH /shopify-integration

Send only the fields to change: `shopDomain`, `apiVersion`, `clientId`, `clientSecret`, `status`. Same rules as POST; none can be empty.

**Response `200`:** same as GET but without `clientId` and `clientSecret`

**Errors:** `400` (bad input, nothing to update), `404` no integration yet, `409` shop domain used by another org

---

## Inventory

<a id="inv-patch"></a>
### 55. PATCH /variants/{variantId}/stock

Send only the fields to change. If the variant has no stock row yet, one is created (missing fields start at 0). `available` is `onHand - reserved`, worked out by the database. Org token only.

| Field | Rule |
|---|---|
| onHand | whole number, 0 or more |
| reserved | whole number, 0 or more |
| costPrice | 0 to 9999999999.99 |

**Response `200`:** `{ "variantId": 7, "onHand": 50, "reserved": 0, "available": 50, "costPrice": 3600.00, "updatedAt": "..." }`

**Errors:** `400` (bad input, nothing to update), `404` variant not found

---

## Customers

Customers of the org (from the token). Any valid token works for now; permissions come later. A customer is shown as:
`{ "customerId", "fullName", "email", "phone", "defaultAddress" (JSON object or null), "notes", "orderCount", "createdAt", "updatedAt" }`

<a id="cus-list"></a>
### 56. GET /customers

| Query | Meaning |
|---|---|
| search | matches name, email or phone, ignoring case |
| page, pageSize | default 1 and 20, pageSize 1 to 50 |

Newest first. **Response `200`:** `{ "page", "pageSize", "totalCount", "items": [ customer, ... ] }`

---

<a id="cus-get"></a>
### 57. GET /customers/{id}

**Response `200`:** one customer. **Errors:** `404`

---

<a id="cus-create"></a>
### 58. POST /customers

| Field | Rule |
|---|---|
| fullName | optional, max 150 |
| email | optional, valid email, max 150, unique per org ignoring case |
| phone | optional, like `+923001234567`, unique per org |
| defaultAddress | optional, JSON object |
| notes | optional text |

Empty text is saved as nothing. **Response `201`:** the customer. **Errors:** `400`, `409` email or phone already used in the org

---

<a id="cus-patch"></a>
### 59. PATCH /customers/{id}

Send only the fields to change (same rules as POST). To clear a field send its flag as `true`: `removeFullName`, `removeEmail`, `removePhone`, `removeDefaultAddress`, `removeNotes`. A value and its flag together give `400`.

**Response `200`:** the customer. **Errors:** `400` (bad input, nothing to update), `404`, `409` email or phone already used

---

<a id="cus-delete"></a>
### 60. DELETE /customers/{id}

**Response `204`**. **Errors:** `404`, `409` the customer has orders

---

## Shopify (connect and orders)

Code lives in its own folder, `Integrations/Shopify/`. Org token only; the org always comes from the token. One connection per organisation (same `shopify_integrations` row as the group above). These endpoints never return the client secret or a Shopify token, and never log them. The secret is still stored as plain text (`TODO: encrypt`). Tokens come from Shopify's client credentials grant and are cached in memory per org until 5 minutes before they expire.

<a id="shopify-connect"></a>
### 61. POST /shopify/connect

| Field | Rule |
|---|---|
| shopDomain | required, max 255, must look like `my-store.myshopify.com` (saved in lower case) |
| clientId | required, max 255 |
| clientSecret | required, max 255 |

The API first asks Shopify for a token with these keys, and saves only if Shopify accepts them. If the org is already connected, the saved keys are replaced; status is set to `ACTIVE`. A new row gets `apiVersion` `2026-10`; an existing row keeps its version.

**Response `200`:** `{ "connected": true, "shopDomain": "my-store.myshopify.com", "status": "ACTIVE" }`

**Errors:** `400` bad input or Shopify refused the keys, `409` the store is connected to another organisation, `502` Shopify could not be reached

---

<a id="shopify-status"></a>
### 62. GET /shopify/status

**Response `200`:** `{ "connected": true, "shopDomain": "my-store.myshopify.com", "status": "ACTIVE" }`, or `{ "connected": false, "shopDomain": null, "status": null }`

---

<a id="shopify-orders"></a>
### 63. GET /shopify/orders

The 20 newest orders, read live from Shopify's Admin GraphQL API. Nothing is saved.

**Response `200`:**
```json
[
  {
    "id": "gid://shopify/Order/1234567890",
    "orderNumber": "#1001",
    "createdAt": "2026-12-07T10:15:00Z",
    "total": 4500.00,
    "currency": "PKR",
    "paymentStatus": "PAID",
    "fulfillmentStatus": "UNFULFILLED",
    "customerName": "Ali Khan",
    "items": [ { "title": "Blue shirt", "sku": "SH-BL-M", "quantity": 2 } ]
  }
]
```
`customerName` is `null` when the Shopify app is not allowed to read customer data; the orders still come back. `sku` and `paymentStatus` can also be `null`.

If Shopify refuses the saved keys, the status is set to `ERROR`; the next successful read sets it back to `ACTIVE`.

**Errors:** `409` Shopify is not connected, or the connection is `DISABLED`; `502` Shopify could not be reached, refused the keys, or refused the query (the message says which)

---

<a id="shopify-disconnect"></a>
### 64. DELETE /shopify/disconnect

Deletes the org's `shopify_integrations` row and its cached token.

**Response `204`**

**Errors:** `404` Shopify is not connected

---

## Notifications

Notifications of the org (from the token), shown in the bell. Any valid token works for now. A notification is shown as:
`{ "notificationId", "title", "link", "isRead", "createdAt" }`

### Automatic notifications
After every successful create, update and delete the API adds a notification by itself (same `notifications` table). The code is `NotificationsController.Add`, called from each controller after its save. If adding the notification fails, the action itself still succeeds. Titles are cut at 200 characters, and secrets are never named. "updated: ..." lists only the fields that were sent.

| Action | Title example | Link |
|---|---|---|
| Order created / updated / deleted | `Order #12 created (total PKR 970,000.00)`, `Order #12 updated: orderStatus, note`, `Order #12 deleted` | `/orders/edit?id=12` (none when deleted) |
| Order item added / updated / removed | `Item "Dell Latitude" added to order #12`, `... updated: quantity`, `... removed from order #12` | `/orders/edit?id=12` |
| Product created / updated / deleted | `Product "Dell Latitude" created`, `... updated: title, status` | `/inventory/products/edit?id=5` (none when deleted) |
| Variant created / updated / deleted | `Variant CZ-LAP-003 (Dell Latitude) created`, `... updated: price` | `/inventory/variants/edit?product=5&id=7` (none when deleted) |
| Product image added / updated / removed | `Image added to product "Dell Latitude"` | `/inventory/products/edit?id=5` |
| Customer created / updated / deleted | `Customer Ali Khan created`, `... updated: phone` (name, else email, else phone, else id) | `/customers/edit?id=3` (none when deleted) |
| Stock updated | `Stock of CZ-LAP-003 updated: on hand 50, reserved 0` | `/inventory/variants/edit?product=5&id=7` |
| Low stock (available is 5 or less after a stock update) | `Low stock: CZ-LAP-003 has 4 available` | same as stock |
| Shopify integration created / updated | `Shopify integration created for my-store.myshopify.com`, `... updated: status` | `/shopify` |

<a id="not-list"></a>
### 65. GET /notifications

| Query | Meaning |
|---|---|
| page, pageSize | default 1 and 20, pageSize 1 to 50 |

Newest first. **Response `200`:** `{ "page", "pageSize", "totalCount", "items": [ notification, ... ] }`

**Errors:** `400` bad page or pageSize

---

<a id="not-create"></a>
### 66. POST /notifications

| Field | Rule |
|---|---|
| title | required, max 200, cannot be empty |
| link | optional, max 255, the page opened on click, e.g. `/orders/1042` |

`isRead` starts as `false`. **Response `201`:** the notification. **Errors:** `400`

---

## Files

<a id="file-get"></a>
### 67. GET /files/{id}

Returns the image bytes (`Content-Type` is the type it was uploaded with). **No token needed**, because browser image tags cannot send one; the random file id (a GUID) is the secret, and it is only ever handed out in `...Url` fields. Every upload gets a new id, so the response is sent with `Cache-Control: public, max-age=31536000, immutable`.

**Response `200`:** the image. **Errors:** `404` unknown id, or the id is not a GUID

Files are saved by logo upload (#1, #5), user photo (#13) and product image upload (#38). They are deleted when the image is replaced or removed, and when its product is deleted.
