(function () {
  "use strict";

  Auth.setupHeader();

  var visualBox = document.getElementById("detail-visual");
  var nameBox = document.getElementById("product-name");
  var priceBox = document.getElementById("product-price");
  var stockBox = document.getElementById("product-stock");
  var descriptionBox = document.getElementById("product-description");
  var buyForm = document.getElementById("buy-form");
  var quantityInput = document.getElementById("quantity");
  var cartButton = document.getElementById("cart-button");
  var buyButton = document.getElementById("buy-button");
  var result = document.getElementById("result");

  var product = null;

  function showResult(message, isSuccess) {
    result.textContent = message;
    result.className = "result " + (isSuccess ? "success" : "failure");
  }

  /* 주소의 ?id=숫자 에서 상품 번호 꺼내기 (숫자가 아니면 거부) */
  var productId = new URLSearchParams(window.location.search).get("id");
  if (!/^[0-9]+$/.test(productId || "")) {
    nameBox.textContent = "잘못된 주소예요.";
    return;
  }

  /* 수량 칸 값을 1 ~ (재고 또는 99) 사이 숫자로 바로잡기 */
  function readQuantity() {
    var max = Math.min(product.stock, 99);
    var value = parseInt(quantityInput.value, 10);
    if (isNaN(value) || value < 1) {
      value = 1;
    }
    if (value > max) {
      value = max;
    }
    quantityInput.value = String(value);
    return value;
  }

  function loadProduct() {
    Auth.api("/rest/v1/products?id=eq." + productId + "&select=*", { allowAnonymous: true })
      .then(function (response) {
        if (!response.ok || !response.data || response.data.length === 0) {
          nameBox.textContent = "상품을 찾을 수 없어요.";
          return;
        }
        product = response.data[0];

        document.title = product.name + " - 콩콩이 쇼핑몰";
        nameBox.textContent = product.name;
        priceBox.textContent = Site.formatPrice(product.price);
        descriptionBox.textContent = product.description;
        visualBox.textContent = "";
        visualBox.appendChild(Site.createVisual(product, "large"));

        if (product.stock < 1) {
          stockBox.textContent = "품절이에요";
          stockBox.className = "stock sold-out";
        } else {
          stockBox.textContent = product.stock <= 5 ? "남은 수량 " + product.stock + "개" : "재고 있음";
          stockBox.className = "stock" + (product.stock <= 5 ? " few" : "");
          quantityInput.max = String(Math.min(product.stock, 99));
          buyForm.hidden = false;
        }
      })
      .catch(function () {
        nameBox.textContent = "서버에 연결하지 못했어요.";
      });
  }

  function setBusy(isBusy) {
    cartButton.disabled = isBusy;
    buyButton.disabled = isBusy;
  }

  cartButton.addEventListener("click", function () {
    var quantity = readQuantity();
    setBusy(true);
    Site.addToCart(product.id, quantity).then(function (outcome) {
      if (outcome.redirected) {
        return;
      }
      if (outcome.ok) {
        showResult("장바구니에 담았어요! 위쪽 메뉴의 장바구니에서 확인할 수 있어요.", true);
      } else {
        showResult(outcome.message, false);
      }
      setBusy(false);
      result.focus();
    });
  });

  buyButton.addEventListener("click", function () {
    var quantity = readQuantity();
    setBusy(true);
    Site.addToCart(product.id, quantity).then(function (outcome) {
      if (outcome.redirected) {
        return;
      }
      if (outcome.ok) {
        window.location.href = "checkout.html";
      } else {
        showResult(outcome.message, false);
        setBusy(false);
        result.focus();
      }
    });
  });

  loadProduct();
})();
