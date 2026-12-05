# Sageant API

Last updated: 5 Dec 2026. 31 endpoints. This file lists what the code does today (read from `Controllers/`).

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
| user | `/users/me` (#7), `/permissions` (#22, #23), `/categories` GET (#27), `/products` GET (#31), and `/roles/{id}` + `/roles/{id}/permissions` (#16, #20) only for the user's own current role |

Permission codes are stored but **not checked yet**. A team member's token can only read, as listed above.

### Error responses

| Status | When | Body |
|---|---|---|
| 400 | Invalid input | Validation errors: `{ "type": "...", "title": "One or more validation errors occurred.", "status": 400, "errors": { "Email": ["The Email field is not a valid e-mail address."] }, "traceId": "..." }`. Rule errors: `{ "message": "..." }` |
| 401 | No token, bad or expired token, or wrong login | no body, or `{ "message": "..." }` for login |
| 403 | A user token on an org-only route, or a token for another org's id | no body |
| 404 | Row not found in your org | `{ "message": "... not found." }` |
| 409 | Duplicate or blocked by related data | `{ "message": "..." }` |
| 502 | Image upload to Blob Storage failed | `{ "message": "..." }` |

### Images
- Images are stored in a private Blob container. The database keeps only the path (`...StorageKey`).
- Responses also carry a `...Url` link: read-only and valid for 24 hours. It is `null` when there is no image or the link could not be made.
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
  "logoStorageKey": "organisations/3/logo.png",
  "currency": "PKR",
  "timezone": "Asia/Karachi",
  "message": null
}
```
- If the logo upload fails, the account is still created. `logoStorageKey` is `null` and `message` says the upload failed.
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
  "logoStorageKey": "organisations/3/logo.png",
  "logoUrl": "https://...blob.core.windows.net/...?sv=...&sig=...",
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
  "logoStorageKey": "organisations/3/logo.png",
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
  "logoStorageKey": "organisations/3/logo-ab12cd34.png",
  "logoUrl": "https://...?sv=...&sig=...",
  "currency": "PKR",
  "timezone": "Asia/Karachi"
}
```
- A new logo gets a new file name. The old file is deleted only after the save works.
- The token keeps the old `name` until the next login. Old tokens stay valid after a password change until they expire.

**Errors:** `400` bad input / nothing to update / wrong or missing `currentPassword`, `401`, `403` id is not your org, `404`, `409` email taken, `502` logo upload failed (nothing was changed)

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
  "profileImageStorageKey": "users/3/5/photo-ab12cd34.png",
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

**Errors:** `400` missing or bad photo, `404`, `502` upload failed (nothing was changed)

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
      "status": "ACTIVE",
      "categoryId": 2,
      "createdAt": "2026-12-02T10:00:00Z",
      "variants": [
        {
          "variantId": 12,
          "sku": "SHOE-42-BLK",
          "title": "Size 42 Black",
          "price": 4500.00,
          "stock": { "onHand": 10, "reserved": 2, "available": 8 }
        }
      ]
    }
  ]
}
```
`totalCount` is the number of matching products before paging. A variant with no inventory row shows `onHand`, `reserved` and `available` as 0.

**Errors:** `400` `{ "message": "..." }` for a bad `status`, `sortBy` or `sortDir`, `page` below 1, or `pageSize` below 1 or above 50. `401` no or bad token.
