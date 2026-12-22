/**
 * Contact form (home and contact pages): sends through FormSubmit without leaving the page.
 * Without JavaScript the form still posts to its action URL.
 */
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("contact-form");
  if (!form) return;

  const done = document.getElementById("form-done");
  const error = document.getElementById("form-error");
  const button = form.querySelector('[type="submit"]');
  const label = button.textContent;

  form.addEventListener("submit", async event => {
    event.preventDefault();
    error.hidden = true;
    button.disabled = true;
    button.textContent = "Sending…";

    const data = new FormData(form);
    const name = data.get("name").trim();

    try {
      const response = await fetch(form.action.replace("formsubmit.co/", "formsubmit.co/ajax/"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          name,
          email: data.get("email").trim(),
          role: data.get("role"),
          message: data.get("message").trim(),
          _subject: `New Inquiry from ${name} (ezrajohn.work)`,
          _template: "table",
          _captcha: "false"
        })
      });
      if (!response.ok) throw new Error(`Server returned ${response.status}`);

      form.reset();
      form.hidden = true;
      done.hidden = false;
      done.focus();
    } catch (err) {
      console.error("Form submission error:", err);
      error.hidden = false;
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });

  document.getElementById("form-again").addEventListener("click", () => {
    done.hidden = true;
    form.hidden = false;
    form.elements.name.focus();
  });
});
