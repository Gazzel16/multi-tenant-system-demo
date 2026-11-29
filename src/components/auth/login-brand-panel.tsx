import { Box, FileText, UsersRound } from "lucide-react";
import { BrandLogo } from "./brand-logo";
import styles from "./auth-form.module.css";

const features = [
  {
    icon: Box,
    title: "Manage Inventory",
    description: "Real-time stock tracking",
  },
  {
    icon: FileText,
    title: "Streamline Orders",
    description: "Faster and more accurate processing",
  },
  {
    icon: UsersRound,
    title: "Work Together",
    description: "Keep your team in sync",
  },
];

export function LoginBrandPanel() {
  return (
    <aside className={styles.brandPanel} aria-label="System Demo workspace">
      <svg
        className={styles.brandArtwork}
        viewBox="0 0 900 900"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="login-deep" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#0B6B3A" />
            <stop offset="1" stopColor="#095530" />
          </linearGradient>
          <linearGradient id="login-green" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#128A4B" />
            <stop offset="1" stopColor="#1BAF62" />
          </linearGradient>
        </defs>
        <path fill="#DCF5E6" d="M0 0H873C812 326 1000 590 686 900H0Z" />
        <path
          fill="url(#login-green)"
          d="M0 0H895C895 301 737 497 832 671 854 760 721 858 573 900H0Z"
        />
        <path
          fill="url(#login-deep)"
          d="M0 0H895C898 375 631 674 349 870 194 821 76 761 0 695Z"
        />
        <path
          fill="#0A5C32"
          opacity=".3"
          d="M620 0H742L846 249 795 371C705 229 652 122 620 0Z"
        />
        <path
          fill="#147A43"
          opacity=".45"
          d="M313 900 541 649C630 590 778 657 740 789L573 900Z"
        />
      </svg>
      <div className={styles.brandContent}>
        <BrandLogo inverted />
        <h2 className={styles.brandHeading}>
          Moving
          <br />
          Your Business
          <br />
          <span>Forward</span>
        </h2>
        <p className={styles.brandDescription}>
          A smarter and more connected workspace for inventory, orders, and team
          management.
        </p>
        <ul className={styles.features}>
          {features.map(({ icon: Icon, title, description }) => (
            <li key={title} className={styles.feature}>
              <span className={styles.featureIcon}>
                <Icon className="size-7" strokeWidth={1.6} aria-hidden="true" />
              </span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
