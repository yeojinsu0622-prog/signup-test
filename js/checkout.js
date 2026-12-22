(function () {
  "use strict";

  if (!Auth.requireLogin()) {
    return;
  }
  Auth.setupHeader();

  var content = document.getElementById("checkout-content");
  var emptyBox = document.getElementById("checkout-empty");
  var summaryList = document.getElementById("summary-list");
  var summaryTotal = document.getElementById("summary-total");
  var form = document.getElementById("order-form");
  var recipientInput = document.getElementById("recipient");
  var phoneInput = document.getElementById("phone");
  var addressInput = document.getElementById("address");
  var memoInput = document.getElementById("memo");
  var recipientError = document.getElementById("recipient-error");
  var phoneError = document.getElementById("phone-error");
  var addressError = document.getElementById("address-error");
  var submitButton = document.getElementById("submit-button");
  var result = document.getElementById("result");

  var pairs = [
    [recipientInput, recipientError],
    [phoneInput, phoneError],
    [addressInput, addressError]
  ];

  function showResult(message, isSuccess) {
    result.textContent = message;
    result.className = "result " + (isSuccess ? "success" : "failure");
  }

  function showFieldError(input, box, message) {
    box.textContent = message;
    box.hidden = false;
    input.setAttribute("aria-invalid", "true");
  }

  function clearErrors() {
    pairs.forEach(function (pair) {
      pair[0].removeAttribute("aria-invalid");
      pair[1].textContent = "";
      pair[1].hidden = true;
    });
    result.textContent = "";
    result.className = "result";
  }

  function renderSummary(items) {
    summaryList.textContent = "";
    var total = 0;
    var hasProblem = false;

    items.forEach(function (item) {
      var product = item.products;
      var problem = Site.cartProblem(item);
      if (problem) {
        hasProblem = true;
      }

      var li = document.createElement("li");
      li.appendChild(Site.createVisual(product || { emoji: "🚫" }, "small"));

      var text = document.createElement("div");
      text.className = "summary-text";
      var name = document.createElement("strong");
      name.textContent = product ? product.name : "(판매 중지된 상품)";
      var detail = document.createElement("span");
      detail.textContent = product
        ? Site.formatPrice(product.price) + " × " + item.quantity + "개 = " +
          Site.formatPrice(product.price * item.quantity)
        : "";
      text.appendChild(name);
      text.appendChild(detail);
      if (problem) {
        var warning = document.createElement("span");
        warning.className = "item-warning";
        warning.textContent = problem;
        text.appendChild(warning);
      }
      li.appendChild(text);
      summaryList.appendChild(li);

      if (product) {
        total += product.price * item.quantity;
      }
    });

    summaryTotal.textContent = Site.formatPrice(total);
    submitButton.disabled = hasProblem;
    if (hasProblem) {
      showResult("장바구니에 확인이 필요한 상품이 있어요. 장바구니에서 먼저 정리해 주세요.", false);
    }
  }

  function load() {
    Site.loadCart().then(function (outcome) {
      if (!outcome.ok) {
        showResult(outcome.message, false);
        return;
      }
      if (outcome.items.length === 0) {
        content.hidden = true;
        emptyBox.hidden = false;
        return;
      }
      emptyBox.hidden = true;
      content.hidden = false;
      renderSummary(outcome.items);
    });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearErrors();

    var recipient = recipientInput.value.trim();
    var phone = phoneInput.value.trim();
    var address = addressInput.value.trim();
    var firstInvalid = null;

    if (recipient.length < 2 || recipient.length > 20) {
      showFieldError(recipientInput, recipientError, "받는 분 이름은 2자 이상 20자 이하로 입력해 주세요.");
      firstInvalid = recipientInput;
    }
    if (!/^[0-9-]{9,15}$/.test(phone)) {
      showFieldError(phoneInput, phoneError, "연락처는 숫자와 - 만 사용해 9~15자로 입력해 주세요.");
      firstInvalid = firstInvalid || phoneInput;
    }
    if (address.length < 5) {
      showFieldError(addressInput, addressError, "주소를 5자 이상 입력해 주세요.");
      firstInvalid = firstInvalid || addressInput;
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "주문 처리 중...";

    Auth.api("/rest/v1/rpc/place_order", {
      method: "POST",
      body: {
        p_recipient: recipient,
        p_phone: phone,
        p_address: address,
        p_memo: memoInput.value.trim()
      }
    }).then(function (response) {
      if (response.ok) {
        window.location.replace("orders.html?done=" + encodeURIComponent(response.data));
        return;
      }
      showResult(Site.errorText(response), false);
      submitButton.disabled = false;
      submitButton.textContent = "결제하기 (모의)";
      result.focus();
      load();
    }).catch(function () {
      showResult("서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.", false);
      submitButton.disabled = false;
      submitButton.textContent = "결제하기 (모의)";
      result.focus();
    });
  });

  load();
})();
