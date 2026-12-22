import React, { useRef, useState } from "react";
import style from "./ContactUs.module.css";
import {
  ClockIcon,
  CrossIcon,
  EmailIcon,
  FacebookIcon,
  InstagramIcon,
  PhoneIcon,
  TwitterXIcon,
} from "../../icons";
import api from "../../api/api";
import toast from "react-hot-toast";
import { toastStyle } from "../../utils/toastStyles";
import { showSuccessModal } from "../../utils/successModal";
import { ClipLoader } from "react-spinners";
import { PhoneNumberUtil } from "google-libphonenumber";
import { PhoneInput } from "react-international-phone";

const ContactUs = () => {
  const [firstname, setFirstname] = useState("");
  const [lastname, setLastname] = useState("");
  const [email, setEmail] = useState("");
  const [phonenumber, setPhonenumber] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");

  // contact us error states

  const [firstnameError, setFirstnameError] = useState("");
  const [lastnameError, setLastnameError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [phonenumberError, setPhonenumberError] = useState("");
  const [subjectError, setSubjectError] = useState("");
  const [descriptionError, setDescriptionError] = useState("");
  const [sendMessageLoader, setSendMessageLoader] = useState(false);
  const [countryflag, setCountryFlag] = useState("gb");
  const [countryCode, setCountryCode] = useState("");
  const [invalidnumber, setInvalidNumber] = useState(false);

  const phoneRef = useRef();

  const phoneUtil = PhoneNumberUtil.getInstance();

  const isPhoneValid = (phone) => {
    try {
      return phoneUtil.isValidNumber(phoneUtil.parseAndKeepRawInput(phone));
    } catch (error) {
      return false;
    }
  };

  const handlePhoneChange = (phone, meta) => {
    setPhonenumberError("");
    setPhonenumber(phone);

    if (meta?.country) {
      setCountryCode(meta.country.dialCode);
      setCountryFlag(meta.country.iso2);
    }

    const isValid = isPhoneValid(phone);
    setInvalidNumber(!isValid);
  };

  const sendMessage = async (e) => {
    e.preventDefault();

    let hasError = false;

    setFirstnameError("");
    setLastnameError("");
    setEmailError("");
    setPhonenumberError("");
    setSubjectError("");
    setDescriptionError("");

    if (!firstname.trim()) {
      setFirstnameError("Please enter your first name.");
      hasError = true;
    }
    if (!lastname.trim()) {
      setLastnameError("Please enter your last name.");
      hasError = true;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email.trim()) {
      setEmailError("Please enter your email address.");
      hasError = true;
    } else if (!emailRegex.test(email)) {
      setEmailError("Invalid email format");
      hasError = true;
    }

    if (!phonenumber.trim()) {
      setPhonenumberError("Phone number is required");
      hasError = true;
    } else if (invalidnumber) {
      setPhonenumberError("Invalid phone number");
      hasError = true;
    }

    if (!subject.trim()) {
      setSubjectError("Please enter a subject.");
      hasError = true;
    }
    if (!description.trim() || description.trim().length < 10) {
      setDescriptionError(
        "Please enter a valid message (at least 10 characters)."
      );
      hasError = true;
    }

    if (hasError) return;

    try {
      const contactData = {
        first_name: firstname,
        last_name: lastname,
        email,
        phoneNumber: phonenumber,
        subject,
        description,
      };

      setSendMessageLoader(true);

      const { data } = await api.post("/contact-us", contactData);

      if (data.code === 200) {
        showSuccessModal("Message sent successfully");

        setFirstname("");
        setLastname("");
        setEmail("");
        setPhonenumber("");
        setSubject("");
        setDescription("");
      } else {
        toast.error("Error while sending", {
          duration: 3000,
          style: toastStyle,
        });
      }
    } catch (error) {
      toast.error("Something went wrong. Please try again.", {
        duration: 3000,
        style: toastStyle,
      });
    } finally {
      setSendMessageLoader(false);
    }
  };

  return (
    <main className={style.contactUsContainer}>
      <section className={style.reachOutContainer}>
        <div>
          <div>
            <div>
              <h2>Share love, donate hope.</h2>
              <p>
                Your generosity powers real change. Get in touch with us for
                partnership inquiries, donation support, or ways to spread the
                word.
              </p>
            </div>

            <div>
              {/* <div>
                <div>
                  <PhoneIcon />
                </div>
                <p>+ 863-267-3634</p>
              </div> */}

              <div>
                <div>
                  <EmailIcon />
                </div>
                <p>support@blimp.help</p>
              </div>

              {/* <div>
                <div>
                  <ClockIcon />
                </div>
                <p>Mon-Fri: 8:00am - 6:00pm</p>
              </div> */}
            </div>

            <div>
              <div>
                <FacebookIcon />
              </div>
              <div>
                <TwitterXIcon />
              </div>
              <div>
                <InstagramIcon />
              </div>
            </div>
          </div>

          <form>
            <h2>Reach out to us !</h2>
            <div className={style.inputContainerOne}>
              <div>
                <label htmlFor="firstname">First Name</label>
                <input
                  type="text"
                  placeholder="First Name"
                  value={firstname}
                  onChange={(e) => setFirstname(e.target.value)}
                />

                {firstnameError && (
                  <p className="input-error-message">{firstnameError}</p>
                )}
              </div>

              <div>
                <label htmlFor="lastname">Last Name</label>
                <input
                  type="text"
                  placeholder="Last Name"
                  value={lastname}
                  onChange={(e) => setLastname(e.target.value)}
                />

                {lastnameError && (
                  <p className="input-error-message">{lastnameError}</p>
                )}
              </div>
            </div>

            <div className={style.inputContainerOne}>
              <div>
                <label htmlFor="email">Email Address</label>
                <input
                  type="text"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

                {emailError && (
                  <p className="input-error-message">{emailError}</p>
                )}
              </div>

              <div>
                <label htmlFor="phone">Phone Number</label>

                <div className={style.phoneContainer}>
                  <PhoneInput
                    aria-labelledby="mobileLabel"
                    forceDialCode={true}
                    defaultCountry={countryflag}
                    value={phonenumber}
                    ref={phoneRef}
                    onChange={(phone, meta) => handlePhoneChange(phone, meta)}
                  />
                </div>

                {phonenumberError && (
                  <p className="input-error-message">{phonenumberError}</p>
                )}
              </div>
            </div>

            <div className={style.inputContainerTwo}>
              <label htmlFor="subject">Subject</label>
              <input
                type="text"
                placeholder="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />

              {subjectError && (
                <p className="input-error-message">{subjectError}</p>
              )}
            </div>

            <div className={style.inputContainerTwotextArea}>
              <label htmlFor="message">Message</label>
              <textarea
                name=""
                id=""
                placeholder="Message"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />

              {descriptionError && (
                <p className="input-error-message">{descriptionError}</p>
              )}
            </div>

            <button className="glossy-btn" onClick={sendMessage}>
              {sendMessageLoader ? (
                <ClipLoader
                  size={"1.8rem"}
                  aria-label="Loading Spinner"
                  data-testid="loader"
                />
              ) : (
                "Send Message"
              )}
            </button>
          </form>
        </div>
      </section>

      <section className={style.contactBannerImage}>
        <div>
          <img
            src="https://www.palestinechronicle.com/wp-content/uploads/2023/06/IMG_3503-scaled.jpg"
            alt=""
          />
        </div>
      </section>
    </main>
  );
};

export default ContactUs;
