import requests

import config

# Every route starts with this (API.md)
API = config.SAGEANT_BASE_URL + "/api/sageant"
TIMEOUT = 30


def _body(r):
    # JSON body if there is one, else the plain text (or None when empty)
    try:
        return r.json()
    except ValueError:
        return r.text or None


def _call(token, method, path, params=None, json=None):
    # Call the API as the signed-in person (their own token)
    r = requests.request(
        method, API + path, params=params, json=json,
        headers={"Authorization": f"Bearer {token}"},
        timeout=TIMEOUT, verify=config.SAGEANT_VERIFY_SSL,
    )
    return r.status_code, _body(r)


def list_orders(token, params):
    # GET /orders (#42)
    return _call(token, "GET", "/orders", params=params)


def get_order(token, order_id):
    # GET /orders/{id} (#43)
    return _call(token, "GET", f"/orders/{order_id}")


def create_order(token, body):
    # POST /orders (#44)
    return _call(token, "POST", "/orders", json=body)


def list_products(token, params):
    # GET /products (#31)
    return _call(token, "GET", "/products", params=params)
