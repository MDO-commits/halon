const form = document.querySelector("[data-feedback-form]");

if (form) {
  const submitButton = form.querySelector("button[type='submit']");
  const statusBox = form.querySelector("[data-form-status]");
  const tokenField = form.querySelector("input[name='smart-token']");
  const endpoint = form.dataset.endpoint || "https://ptc01.ru/sklad/handler.php";
  const sitekey = form.dataset.sitekey || "ysc1_km5w7cL7jHDKi2hN8CITfUY6RklAEmay3FLoR2Q618f16335";
  const captchaContainer = form.querySelector("[data-smart-captcha]");

  const setStatus = (message, type) => {
    if (!statusBox) return;
    statusBox.textContent = message;
    statusBox.className = `form-status is-visible is-${type}`;
  };

  const clearStatus = () => {
    if (!statusBox) return;
    statusBox.textContent = "";
    statusBox.className = "form-status";
  };

  const resetCaptcha = () => {
    if (window.smartCaptcha && captchaContainer?.dataset.widgetId) {
      window.smartCaptcha.reset(captchaContainer.dataset.widgetId);
    }
    if (tokenField) tokenField.value = "";
  };

  const renderCaptcha = () => {
    if (!window.smartCaptcha || !captchaContainer || captchaContainer.dataset.widgetId) {
      return;
    }

    const widgetId = window.smartCaptcha.render(captchaContainer, {
      sitekey,
      invisible: false,
      callback: (token) => {
        if (tokenField) tokenField.value = token;
        clearStatus();
      },
      "expired-callback": () => {
        if (tokenField) tokenField.value = "";
      },
      "error-callback": () => {
        if (tokenField) tokenField.value = "";
        setStatus("Не удалось загрузить капчу. Проверьте ключ и домен сайта.", "error");
      }
    });

    captchaContainer.dataset.widgetId = String(widgetId);
  };

  let attempts = 0;
  const waitForCaptcha = () => {
    if (window.smartCaptcha) {
      renderCaptcha();
      return;
    }
    if (attempts > 40) {
      setStatus("Скрипт SmartCaptcha не загрузился. Для реальной отправки нужен рабочий sitekey под ваш домен.", "error");
      return;
    }
    attempts += 1;
    window.setTimeout(waitForCaptcha, 250);
  };

  waitForCaptcha();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearStatus();

    if (!tokenField?.value) {
      setStatus("Подтвердите, что вы не робот, перед отправкой формы.", "error");
      return;
    }

    submitButton?.setAttribute("disabled", "disabled");

    const payload = new FormData(form);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        body: payload
      });

      const result = await response.json();

      if (result.success) {
        form.reset();
        if (tokenField) tokenField.value = "";
        setStatus("Спасибо за заявку! Наш специалист свяжется с вами в ближайшее время.", "success");
        resetCaptcha();
        return;
      }

      const errorMessage = result.errors?.smartCaptcha || result.errors?.message || "Форма не отправлена. Проверьте настройки обработчика и капчи.";
      setStatus(errorMessage, "error");
      resetCaptcha();
    } catch (error) {
      setStatus("Не удалось отправить форму. Нужен рабочий backend-обработчик и разрешенный домен для SmartCaptcha.", "error");
      resetCaptcha();
    } finally {
      submitButton?.removeAttribute("disabled");
    }
  });
}
