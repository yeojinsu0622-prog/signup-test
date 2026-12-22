(function () {
  "use strict";

  /* 로그인하지 않았으면 로그인 페이지로 이동 */
  if (!Auth.requireLogin()) {
    return;
  }
  Auth.setupHeader();

  var content = document.getElementById("cart-content");
  var emptyBox = document.getElementById("cart-empty");
  var rows = document.getElementById("cart-rows");
  var totalBox = document.getElementById("cart-total");
  var orderButton = document.getElementById("order-button");
  var result = document.getElementById("result");

  function showResult(message, isSuccess) {
    result.textContent = message;
    result.className = "result " + (isSuccess ? "success" : "failure");
  }

  function createCell(className) {
    var cell = document.createElement("td");
    cell.className = className;
    return cell;
  }

  /* 한 줄 그리기. 문제가 있으면 상품 이름 아래에 안내 문구를 보여줌 */
  function renderRow(item) {
    var product = item.products;
    var problem = Site.cartProblem(item);
    var row = document.createElement("tr");

    var itemCell = createCell("col-item");
    var wrap = document.createElement("div");
    wrap.className = "cart-item";
    wrap.appendChild(Site.createVisual(product || { emoji: "🚫" }, "small"));

    var text = document.createElement("div");
    if (product) {
      var link = document.createElement("a");
      link.href = "product.html?id=" + encodeURIComponent(product.id);
      link.textContent = product.name;
      text.appendChild(link);
    } else {
      text.appendChild(document.createTextNode("(판매 중지된 상품)"));
    }
    if (problem) {
      var warning = document.createElement("p");
      warning.className = "item-warning";
      warning.textContent = problem;
      text.appendChild(warning);
    }
    wrap.appendChild(text);
    itemCell.appendChild(wrap);
    row.appendChild(itemCell);

    var priceCell = createCell("col-price");
    priceCell.textContent = product ? Site.formatPrice(product.price) : "-";
    row.appendChild(priceCell);

    var qtyCell = createCell("col-qty");
    if (product) {
      var input = document.createElement("input");
      input.type = "number";
      input.min = "1";
      input.max = String(Math.min(Math.max(product.stock, 1), 99));
      input.value = String(item.quantity);
      input.inputMode = "numeric";
      input.setAttribute("aria-label", product.name + " 수량");
      input.addEventListener("change", function () {
        changeQuantity(item, input);
      });
      qtyCell.appendChild(input);
    } else {
      qtyCell.textContent = String(item.quantity);
    }
    row.appendChild(qtyCell);

    var sumCell = createCell("col-sum");
    sumCell.textContent = product ? Site.formatPrice(product.price * item.quantity) : "-";
    row.appendChild(sumCell);

    var removeCell = createCell("col-remove");
    var removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "mini-button delete";
    removeButton.textContent = "삭제";
    removeButton.setAttribute("aria-label", (product ? product.name : "상품") + " 삭제");
    removeButton.addEventListener("click", function () {
      removeItem(item, removeButton);
    });
    removeCell.appendChild(removeButton);
    row.appendChild(removeCell);

    return { row: row, problem: problem };
  }

  function render(items) {
    rows.textContent = "";

    if (items.length === 0) {
      content.hidden = true;
      emptyBox.hidden = false;
      return;
    }
    emptyBox.hidden = true;
    content.hidden = false;

    var total = 0;
    var hasProblem = false;
    items.forEach(function (item) {
      var built = renderRow(item);
      rows.appendChild(built.row);
      if (built.problem) {
        hasProblem = true;
      }
      if (item.products) {
        total += item.products.price * item.quantity;
      }
    });

    totalBox.textContent = Site.formatPrice(total);
    orderButton.disabled = hasProblem;
    orderButton.title = hasProblem ? "안내 문구가 있는 상품을 먼저 정리해 주세요." : "";
  }

  function load() {
    Site.loadCart().then(function (outcome) {
      if (!outcome.ok) {
        showResult(outcome.message, false);
        return;
      }
      render(outcome.items);
      Site.refreshCartCount();
    });
  }

  function changeQuantity(item, input) {
    var max = Math.min(item.products.stock, 99);
    var value = parseInt(input.value, 10);
    if (isNaN(value) || value < 1) {
      value = 1;
    }
    if (value > max) {
      value = Math.max(max, 1);
      showResult("재고보다 많이 담을 수 없어요. 남은 수량은 " + item.products.stock + "개예요.", false);
    } else {
      result.textContent = "";
      result.className = "result";
    }
    input.value = String(value);

    Auth.api("/rest/v1/cart_items?product_id=eq." + item.product_id, {
      method: "PATCH",
      prefer: "return=minimal",
      body: { quantity: value }
    }).then(function (response) {
      if (response.ok) {
        load();
      } else {
        showResult("수량을 바꾸지 못했어요.", false);
      }
    }).catch(function () {
      showResult("서버에 연결하지 못했어요.", false);
    });
  }

  function removeItem(item, button) {
    button.disabled = true;
    Auth.api("/rest/v1/cart_items?product_id=eq." + item.product_id, {
      method: "DELETE",
      prefer: "return=minimal"
    }).then(function (response) {
      if (response.ok) {
        showResult("장바구니에서 뺐어요.", true);
        load();
      } else {
        showResult("삭제하지 못했어요.", false);
        button.disabled = false;
      }
    }).catch(function () {
      showResult("서버에 연결하지 못했어요.", false);
      button.disabled = false;
    });
  }

  orderButton.addEventListener("click", function () {
    window.location.href = "checkout.html";
  });

  load();
})();
