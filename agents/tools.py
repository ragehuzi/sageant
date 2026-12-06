import json
import logging
import re

import sageant_api

log = logging.getLogger("sageant.agent")

# Fixed words from API.md
ORDER_STATUS = {"PENDING", "CONFIRMED", "SHORTAGE", "CANCELLED", "COMPLETED"}
PAYMENT_STATUS = {"UNPAID", "PARTIAL", "PAID", "REFUNDED"}
PAYMENT_METHOD = {"COD", "CARD", "BANK_TRANSFER", "WALLET"}
PRODUCT_STATUS = {"ACTIVE", "DRAFT", "ARCHIVED"}
SORT_BY = {"title", "price", "createdAt"}
SORT_DIR = {"asc", "desc"}


# Tool list sent to the LLM (only the four allow-listed endpoints)
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "list_orders",
            "description": "List orders, newest first. All filters are optional.",
            "parameters": {
                "type": "object",
                "properties": {
                    "orderStatus": {"type": "string", "enum": sorted(ORDER_STATUS)},
                    "paymentStatus": {"type": "string", "enum": sorted(PAYMENT_STATUS)},
                    "customerId": {"type": "integer"},
                    "page": {"type": "integer", "description": "1 or more"},
                    "pageSize": {"type": "integer", "description": "1 to 50, default 10"},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_order",
            "description": "Get one order with its customer and items.",
            "parameters": {
                "type": "object",
                "properties": {"orderId": {"type": "integer"}},
                "required": ["orderId"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_order",
            "description": (
                "Create an order. Only call when the user has given every item and quantity. "
                "Use variantId only from list_products results. Leave out customerId for a guest order."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "items": {
                        "type": "array",
                        "description": "At least one item. With variantId, title and price come from the variant. Without it, title and unitPrice are required.",
                        "items": {
                            "type": "object",
                            "properties": {
                                "variantId": {"type": "integer"},
                                "quantity": {"type": "integer", "description": "1 or more"},
                                "title": {"type": "string"},
                                "unitPrice": {"type": "number"},
                            },
                            "required": ["quantity"],
                        },
                    },
                    "customerId": {"type": "integer"},
                    "paymentMethod": {"type": "string", "enum": sorted(PAYMENT_METHOD)},
                    "shippingTotal": {"type": "number", "description": "0 or more"},
                    "shippingAddress": {"type": "object", "description": "For example {\"city\": \"Karachi\"}"},
                    "note": {"type": "string"},
                },
                "required": ["items"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_products",
            "description": "List products with their variants, prices and stock. All filters are optional.",
            "parameters": {
                "type": "object",
                "properties": {
                    "search": {"type": "string", "description": "Matches product title or variant SKU"},
                    "categoryId": {"type": "integer"},
                    "status": {"type": "string", "enum": sorted(PRODUCT_STATUS)},
                    "sku": {"type": "string", "description": "Exact variant SKU"},
                    "minPrice": {"type": "number"},
                    "maxPrice": {"type": "number"},
                    "inStock": {"type": "boolean"},
                    "outOfStock": {"type": "boolean"},
                    "page": {"type": "integer", "description": "1 or more"},
                    "pageSize": {"type": "integer", "description": "1 to 50, default 10"},
                    "sortBy": {"type": "string", "enum": sorted(SORT_BY)},
                    "sortDir": {"type": "string", "enum": sorted(SORT_DIR)},
                },
            },
        },
    },
]


def _is_int(v, low=1, high=None):
    # Real int (not bool) inside the range
    return isinstance(v, int) and not isinstance(v, bool) and v >= low and (high is None or v <= high)


def _is_num(v, low=0):
    # Int or float (not bool), at least low
    return isinstance(v, (int, float)) and not isinstance(v, bool) and v >= low


def _check_known(args, allowed):
    # Refuse any argument the tool does not have
    extra = set(args) - allowed
    if extra:
        raise ValueError(f"Unknown arguments: {', '.join(sorted(extra))}")


def _check_word(args, key, words):
    # Fixed word, case-insensitive, sent in upper case
    if key in args:
        if not isinstance(args[key], str) or args[key].upper() not in words:
            raise ValueError(f"{key} must be one of {', '.join(sorted(words))}")
        args[key] = args[key].upper()


def _check_paging(args):
    if "page" in args and not _is_int(args["page"]):
        raise ValueError("page must be 1 or more")
    if "pageSize" in args and not _is_int(args["pageSize"], 1, 50):
        raise ValueError("pageSize must be 1 to 50")


def _check_list_orders(args):
    _check_known(args, {"orderStatus", "paymentStatus", "customerId", "page", "pageSize"})
    _check_word(args, "orderStatus", ORDER_STATUS)
    _check_word(args, "paymentStatus", PAYMENT_STATUS)
    if "customerId" in args and not _is_int(args["customerId"]):
        raise ValueError("customerId must be a whole number, 1 or more")
    _check_paging(args)


def _check_get_order(args):
    _check_known(args, {"orderId"})
    if not _is_int(args.get("orderId")):
        raise ValueError("orderId is required, a whole number, 1 or more")


def _check_create_order(args):
    _check_known(args, {"items", "customerId", "paymentMethod", "shippingTotal", "shippingAddress", "note"})
    items = args.get("items")
    if not isinstance(items, list) or not items:
        raise ValueError("items is required: at least one item")
    for i, item in enumerate(items, 1):
        if not isinstance(item, dict):
            raise ValueError(f"item {i} must be an object")
        _check_known(item, {"variantId", "quantity", "title", "unitPrice"})
        if not _is_int(item.get("quantity")):
            raise ValueError(f"item {i}: quantity is required, 1 or more")
        if "variantId" in item:
            if not _is_int(item["variantId"]):
                raise ValueError(f"item {i}: variantId must be a whole number, 1 or more")
        else:
            # Without a variant the API needs title and unitPrice
            if not isinstance(item.get("title"), str) or not item["title"].strip():
                raise ValueError(f"item {i}: title is required when there is no variantId")
            if not _is_num(item.get("unitPrice")):
                raise ValueError(f"item {i}: unitPrice (0 or more) is required when there is no variantId")
    if "customerId" in args and not _is_int(args["customerId"]):
        raise ValueError("customerId must be a whole number, 1 or more")
    _check_word(args, "paymentMethod", PAYMENT_METHOD)
    if "shippingTotal" in args and not _is_num(args["shippingTotal"]):
        raise ValueError("shippingTotal must be 0 or more")
    if "shippingAddress" in args and not isinstance(args["shippingAddress"], dict):
        raise ValueError("shippingAddress must be an object")
    if "note" in args and not isinstance(args["note"], str):
        raise ValueError("note must be text")


def _check_list_products(args):
    _check_known(args, {"search", "categoryId", "status", "sku", "minPrice", "maxPrice",
                        "inStock", "outOfStock", "page", "pageSize", "sortBy", "sortDir"})
    for key in ("search", "sku"):
        if key in args and not isinstance(args[key], str):
            raise ValueError(f"{key} must be text")
    if "categoryId" in args and not _is_int(args["categoryId"]):
        raise ValueError("categoryId must be a whole number, 1 or more")
    _check_word(args, "status", PRODUCT_STATUS)
    for key in ("minPrice", "maxPrice"):
        if key in args and not _is_num(args[key]):
            raise ValueError(f"{key} must be 0 or more")
    for key in ("inStock", "outOfStock"):
        if key in args:
            if not isinstance(args[key], bool):
                raise ValueError(f"{key} must be true or false")
            args[key] = "true" if args[key] else "false"
    _check_paging(args)
    if "sortBy" in args and args["sortBy"] not in SORT_BY:
        raise ValueError("sortBy must be title, price or createdAt")
    if "sortDir" in args and args["sortDir"] not in SORT_DIR:
        raise ValueError("sortDir must be asc or desc")


# Default page size when the LLM does not ask for one (keeps the prompt small)
DEFAULT_PAGE_SIZE = 10


def _slim(name, body):
    # Keep only what the LLM needs; drops image links, descriptions and specifications
    if name == "list_products" and isinstance(body, dict) and isinstance(body.get("items"), list):
        items = []
        for p in body["items"]:
            items.append({
                "productId": p.get("productId"),
                "title": p.get("title"),
                "status": p.get("status"),
                "categoryId": p.get("categoryId"),
                "variants": [
                    {
                        "variantId": v.get("variantId"),
                        "sku": v.get("sku"),
                        "title": v.get("title"),
                        "price": v.get("price"),
                        "attributes": v.get("attributes"),
                        "available": (v.get("stock") or {}).get("available"),
                    }
                    for v in p.get("variants") or []
                ],
            })
        return {**body, "items": items}
    return body


def _mask(text):
    # Hide phone numbers in logs
    return re.sub(r"\+?\d[\d\s-]{7,}\d", "***", text)


class AuthExpired(Exception):
    # The person's token was refused (401): they must sign in again
    pass


def run_tool(name, arguments, token):
    # Check the LLM's arguments in code, call the API as the signed-in person, return JSON text for the LLM
    try:
        args = json.loads(arguments or "{}")
        if not isinstance(args, dict):
            raise ValueError("arguments must be a JSON object")
        if name == "list_orders":
            _check_list_orders(args)
            args.setdefault("pageSize", DEFAULT_PAGE_SIZE)
            status, body = sageant_api.list_orders(token, args)
        elif name == "get_order":
            _check_get_order(args)
            status, body = sageant_api.get_order(token, args["orderId"])
        elif name == "create_order":
            _check_create_order(args)
            status, body = sageant_api.create_order(token, args)
        elif name == "list_products":
            _check_list_products(args)
            args.setdefault("pageSize", DEFAULT_PAGE_SIZE)
            status, body = sageant_api.list_products(token, args)
        else:
            raise ValueError(f"Unknown tool {name}")
    except (ValueError, json.JSONDecodeError) as e:
        log.info("tool=%s args=%s status=refused (%s)", name, _mask(str(arguments)), e)
        return json.dumps({"error": str(e)})

    log.info("tool=%s args=%s status=%s", name, _mask(json.dumps(args)), status)
    if status == 401:
        raise AuthExpired()
    # Real API status and message go back to the LLM, not hidden
    return json.dumps({"status": status, "body": _slim(name, body)}, default=str, separators=(",", ":"))
