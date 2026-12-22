import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import styles from "./Footer.module.css";
import blimpLogo from "../../assets/BlimpLogo1.png";
import { FacebookIcon, InstagramIcon, TwitterXIcon } from "../../icons";
import toast from "react-hot-toast";
import { toastStyle } from "../../utils/toastStyles";
import { showSuccessModal } from "../../utils/successModal";
import api from "../../api/api";
import { ClipLoader } from "react-spinners";
import { useAuth } from "../../context/AuthContext";
import {
  GOOGLE_INCLUDED_LANGUAGES,
  INDIAN_LANGUAGES,
  getSavedLanguageCode,
  setGoogleTranslateCookie,
} from "../../utils/indianLanguages";

const Footer = () => {
  const { user } = useAuth();
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [selectedLang, setSelectedLang] = useState(() => getSavedLanguageCode());
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [langSearch, setLangSearch] = useState("");
  const langDropdownRef = useRef(null);
  const langSearchInputRef = useRef(null);
  const pendingLangRef = useRef(null);

  const menus = [
    {
      name: "How it Works",
      link: "/works",
    },
    {
      name: "Team",
      link: "/aboutus",
    },
    {
      name: "Privacy Policy",
      link: "#",
    },
    {
      name: "FAQ",
      link: "/faq",
    },
    {
      name: "Platform Fee",
      link: "/platform-fee",
    },
    {
      name: "Terms & Conditions",
      link: "#",
    },
  ];

  const [subscribeEmail, setSubscribeEmail] = useState("");

  const [subscribeNewsLetters, setSubscribeNewsLetters] = useState({
    loading: false,
    error: null,
    data: {},
  });

  useEffect(() => {
    if (user?.email) {
      const storedSub = localStorage.getItem(`subscribed_${user.email}`);
      if (
        user?.is_subscribed ||
        user?.isSubscribed ||
        user?.newsletter_subscribed ||
        storedSub === "true"
      ) {
        setIsSubscribed(true);
      } else {
        setSubscribeEmail(user.email);
      }
    }
  }, [user]);

  const applyGoogleLanguage = (langCode) => {
    const combo = document.querySelector(".goog-te-combo");
    if (!combo) return false;

    const targetValue = langCode === "en" ? "en" : langCode;
    const hasOption = Array.from(combo.options).some(
      (opt) => opt.value === targetValue
    );

    if (langCode === "en" && !hasOption) {
      combo.value = "";
      combo.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

    if (!hasOption) return false;
    combo.value = targetValue;
    combo.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const initTranslate = () => {
      const mountEl = document.getElementById("google_translate_element");
      if (!mountEl || !window.google?.translate?.TranslateElement) return;
      if (mountEl.childElementCount === 0) {
        new window.google.translate.TranslateElement(
          {
            pageLanguage: "en",
            includedLanguages: GOOGLE_INCLUDED_LANGUAGES,
            autoDisplay: false,
          },
          "google_translate_element"
        );
      }

      const target = pendingLangRef.current;
      if (target) {
        window.setTimeout(() => {
          if (applyGoogleLanguage(target)) {
            pendingLangRef.current = null;
          }
        }, 250);
      }
    };

    window.googleTranslateElementInit = initTranslate;

    if (window.google?.translate?.TranslateElement) {
      initTranslate();
      return;
    }

    const existingScript = document.getElementById("google-translate-script");
    if (!existingScript) {
      const script = document.createElement("script");
      script.id = "google-translate-script";
      script.src =
        "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  useEffect(() => {
    if (!langMenuOpen) return;

    const handleClickOutside = (event) => {
      if (
        langDropdownRef.current &&
        !langDropdownRef.current.contains(event.target)
      ) {
        setLangMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setLangMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    langSearchInputRef.current?.focus();

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [langMenuOpen]);

  const currentLanguage = useMemo(
    () =>
      INDIAN_LANGUAGES.find((lang) => lang.code === selectedLang) ||
      INDIAN_LANGUAGES[0],
    [selectedLang]
  );

  const filteredLanguages = useMemo(() => {
    const query = langSearch.trim().toLowerCase();
    if (!query) return INDIAN_LANGUAGES;
    return INDIAN_LANGUAGES.filter(
      (lang) =>
        lang.name.toLowerCase().includes(query) ||
        lang.nativeName.toLowerCase().includes(query) ||
        lang.code.toLowerCase().includes(query)
    );
  }, [langSearch]);

  const handleSelectLanguage = (langCode) => {
    setSelectedLang(langCode);
    setLangMenuOpen(false);
    setLangSearch("");

    try {
      localStorage.setItem("blimpLanguage", langCode);
    } catch {
      // ignore storage errors
    }
    setGoogleTranslateCookie(langCode);

    if (applyGoogleLanguage(langCode)) {
      if (langCode === "en") {
        // Ensure original English text is restored cleanly if still marked translated
        window.setTimeout(() => {
          if (document.documentElement.classList.contains("translated-ltr")) {
            window.location.reload();
          }
        }, 250);
      }
      return;
    }

    pendingLangRef.current = langCode;
    let attempts = 0;
    const pollId = window.setInterval(() => {
      attempts += 1;
      if (applyGoogleLanguage(langCode)) {
        pendingLangRef.current = null;
        window.clearInterval(pollId);
      } else if (attempts >= 15) {
        window.clearInterval(pollId);
        window.location.reload();
      }
    }, 200);
  };

  const handleSubscribe = async () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!subscribeEmail) {
      toast.error("Please enter an email", {
        duration: 3000,
        style: toastStyle,
      });
      return;
    } else if (!emailRegex.test(subscribeEmail)) {
      toast.error("Please enter a valid email", {
        duration: 3000,
        style: toastStyle,
      });
      return;
    }

    try {
      setSubscribeNewsLetters((prev) => ({
        ...prev,
        loading: true,
        error: null,
      }));

      const { data } = await api.post("/subscribeNewsLetters", {
        email: subscribeEmail,
      });

      if (data?.code === 400) {
        if (data?.message?.toLowerCase().includes("already")) {
          const emailKey = user?.email || subscribeEmail;
          if (emailKey) {
            localStorage.setItem(`subscribed_${emailKey}`, "true");
          }
          setIsSubscribed(true);
        }
        setSubscribeNewsLetters({
          loading: false,
          error: data.message,
          data: {},
        });
        toast.error(data.message, { duration: 3000, style: toastStyle });
        return;
      }

      setSubscribeNewsLetters({ loading: false, error: null, data });

      showSuccessModal(data.message || "Subscribed successfully!");
      const emailKey = user?.email || subscribeEmail;
      if (emailKey) {
        localStorage.setItem(`subscribed_${emailKey}`, "true");
      }
      setIsSubscribed(true);
      setSubscribeEmail("");
    } catch (error) {
      setSubscribeNewsLetters({
        loading: false,
        error: error.message,
        data: {},
      });
    }
  };

  return (
    <>
      <footer className={styles.footer}>
        <div>
          <div>
            <div>
              <h2>
                One email. One story. Every week. Sign up for the Blimp
                newsletter.
              </h2>
              <div>
                {isSubscribed ? (
                  <p className={styles.alreadySubscribedText}>Already Subscribed</p>
                ) : (
                  <>
                    <input
                      type="text"
                      placeholder="Enter Email"
                      value={subscribeEmail}
                      onChange={(e) => {
                        setSubscribeEmail(e.target.value);
                      }}
                    />
                    <button
                      disabled={subscribeNewsLetters?.loading}
                      onClick={handleSubscribe}
                    >
                      {subscribeNewsLetters?.loading ? (
                        <ClipLoader
                          size={"3rem"}
                          aria-label="Loading Spinner"
                          data-testid="loader"
                          color="#fff"
                        />
                      ) : (
                        "subscribe"
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className={styles.linkContainer}>
              <div>
                <a
                  href="https://www.facebook.com/profile.php?id=61594322785083"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                >
                  <FacebookIcon />
                </a>
                <a
                  href="https://x.com/blimphelp"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="X (Twitter)"
                >
                  <TwitterXIcon />
                </a>
                <a
                  href="https://www.instagram.com/blimp.help?fqnt=Ymxtb2k0bWUwNHIy&utm_source=qr"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                >
                  <InstagramIcon />
                </a>
              </div>

              <div
                className={`${styles.languageSelector} notranslate`}
                ref={langDropdownRef}
              >
                <button
                  type="button"
                  className={styles.languageBtn}
                  onClick={() => setLangMenuOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={langMenuOpen}
                  aria-label="Select website language"
                >
                  <span>{currentLanguage.shortLabel}</span>
                  <svg
                    className={`${styles.langChevron} ${
                      langMenuOpen ? styles.langChevronOpen : ""
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {langMenuOpen && (
                  <div
                    className={styles.languageMenu}
                    role="listbox"
                    aria-label="Indian Languages"
                  >
                    <div className={styles.langSearchBox}>
                      <input
                        ref={langSearchInputRef}
                        type="text"
                        placeholder="Search language..."
                        value={langSearch}
                        onChange={(e) => setLangSearch(e.target.value)}
                        className={styles.langSearchInput}
                      />
                    </div>
                    <div className={styles.langOptionsList}>
                      {filteredLanguages.length > 0 ? (
                        filteredLanguages.map((lang) => {
                          const isActive = lang.code === selectedLang;
                          return (
                            <button
                              key={lang.code}
                              type="button"
                              role="option"
                              aria-selected={isActive}
                              className={`${styles.langOption} ${
                                isActive ? styles.langOptionActive : ""
                              }`}
                              onClick={() => handleSelectLanguage(lang.code)}
                            >
                              <span className={styles.langNames}>
                                <span className={styles.langEnglish}>
                                  {lang.name}
                                </span>
                                <span className={styles.langNative}>
                                  {lang.nativeName}
                                </span>
                              </span>
                              {isActive && (
                                <span className={styles.langCheck}>✓</span>
                              )}
                            </button>
                          );
                        })
                      ) : (
                        <div className={styles.langEmpty}>
                          No language found
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div
                id="google_translate_element"
                className={styles.hiddenTranslateMount}
                aria-hidden="true"
              />
            </div>
          </div>

          <i
            className={styles.disclaimerText}
            style={{
              color: "#fff",
              fontSize: "var(--font-vsmall)",
            }}
          >
            By signing up, you agree to the{" "}
            <span
              style={{ cursor: "pointer", textDecoration: "underline" }}
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("open-privacy-policy", { detail: { type: "terms" } })
                )
              }
            >
              Terms of Use
            </span>{" "}
            and{" "}
            <span
              style={{ cursor: "pointer", textDecoration: "underline" }}
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("open-privacy-policy", { detail: { type: "privacy" } })
                )
              }
            >
              Privacy Policy
            </span>{" "}
            & to receive electronic communications from BLIMP, which may include
            marketing promotions, advertisements and sponsored content.
          </i>

          <div>
            <Link
              to="/"
              className={styles.footerLogoLink}
              aria-label="Go to Home"
              onClick={() => window.scrollTo(0, 0)}
            >
              <img src={blimpLogo} alt="Blimp Company Logo" width={100} />
            </Link>
          </div>

          <div className={styles.menuContainer}>
            {menus.map((item) => {
              const isPrivacy = item.name.toLowerCase().includes("privacy");
              const isTerms = item.name.toLowerCase().includes("terms");
              if (isPrivacy || isTerms) {
                return (
                  <span
                    key={item.name}
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent("open-privacy-policy", {
                          detail: { type: isTerms ? "terms" : "privacy" },
                        })
                      )
                    }
                  >
                    {item.name}
                  </span>
                );
              }
              return (
                <Link to={item?.link} key={item.name}>
                  {item.name}
                </Link>
              );
            })}
          </div>
        </div>
      </footer>
      <div className={styles.copyrightContainer}>
        <p>Copyright @ 2024. All Rights Reserved</p>
      </div>
    </>
  );
};

export default Footer;
