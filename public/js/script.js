document.addEventListener("DOMContentLoaded", function () {
  const navToggle = document.querySelector(".nav-toggle");
  const navLinks = document.querySelector(".nav-links");

  if (navToggle && navLinks) {
    navToggle.addEventListener("click", function () {
      const open = navLinks.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  function showStatus(form, message, ok) {
    let status = form.querySelector(".form-status");
    if (!status) {
      status = document.createElement("p");
      status.className = "form-status";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      form.appendChild(status);
    }
    status.textContent = message;
    status.classList.toggle("error", !ok);
    status.classList.toggle("success", Boolean(ok));
  }

  async function submitForm(form, endpoint, payload, successMessage) {
    const button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = true;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      let data = {};
      try {
        data = await response.json();
      } catch {
        data = { message: response.ok ? successMessage : "Unexpected server response" };
      }

      const message = data.message || successMessage;
      showStatus(form, message, response.ok);

      if (response.ok) {
        form.reset();
      }
    } catch (error) {
      console.error("Fetch Error:", error);
      showStatus(form, "Network error — please try again.", false);
    } finally {
      if (button) button.disabled = false;
    }
  }

  const contactForm = document.getElementById("contactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", function (e) {
      e.preventDefault();
      submitForm(
        contactForm,
        "/send-email",
        {
          name: document.getElementById("name").value,
          email: document.getElementById("email").value,
          message: document.getElementById("message").value,
        },
        "Email sent successfully"
      );
    });
  }

  const internationalForm = document.getElementById("internationalForm");
  if (internationalForm) {
    internationalForm.addEventListener("submit", function (e) {
      e.preventDefault();
      const country = document.getElementById("intlCountry");
      const message = document.getElementById("intlMessage");
      const baseMessage = message ? message.value : "";
      submitForm(
        internationalForm,
        "/send-email",
        {
          name: document.getElementById("intlName").value,
          email: document.getElementById("intlEmail").value,
          country: country ? country.value : "",
          topic: "International Enquiry",
          message: baseMessage,
        },
        "Enquiry sent! We will contact you within one business day."
      );
    });
  }

  const businessFormConfigs = [
    {
      id: "prebookForm",
      topic: "Smart Billing Pre-Booking",
      success: "Pre-booking successful! We will contact you soon.",
      fields: {
        business: "business",
        owner: "owner",
        email: "email",
        phone: "phone",
        requirements: "requirements",
      },
    },
    {
      id: "trialFormAuto",
      topic: "Auto Reply Trial Request",
      success: "Trial request sent! We will contact you soon.",
      fields: {
        business: "businessAuto",
        owner: "ownerAuto",
        email: "emailAuto",
        phone: "phoneAuto",
        requirements: "requirementsAuto",
      },
    },
    {
      id: "demoFormDaily",
      topic: "Daily Reporting Demo Request",
      success: "Demo request sent! We will contact you soon.",
      fields: {
        business: "businessDaily",
        owner: "ownerDaily",
        email: "emailDaily",
        phone: "phoneDaily",
        requirements: "requirementsDaily",
      },
    },
    {
      id: "contactFormSite",
      topic: "Site Master Contact Request",
      success: "Message sent! We will contact you soon.",
      fields: {
        business: "businessSite",
        owner: "ownerSite",
        email: "emailSite",
        phone: "phoneSite",
        requirements: "requirementsSite",
      },
    },
  ];

  for (const config of businessFormConfigs) {
    const form = document.getElementById(config.id);
    if (!form) continue;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const payload = { topic: config.topic };
      for (const [key, fieldId] of Object.entries(config.fields)) {
        const el = document.getElementById(fieldId);
        payload[key] = el ? el.value : "";
      }
      submitForm(form, "/prebook", payload, config.success);
    });
  }
});
