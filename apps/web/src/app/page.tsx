import Image from 'next/image';
import Link from 'next/link';
import styles from './landing.module.css';

export default function LandingPage() {
  return (
    <div className={styles.landing}>
      <div className={styles.container}>
        <header className={styles.header}>
          <Link className={styles.logo} href="/" aria-label="Туда-Сюда, главная">
            Туда<span aria-hidden="true">·</span>Сюда
          </Link>
          <nav className={styles.nav} aria-label="Навигация по сайту">
            <Link href="/about">Как это работает</Link>
            <Link href="/login">Войти</Link>
          </nav>
        </header>

        <main className={styles.main}>
          <section className={styles.hero} aria-labelledby="landing-title">
            <div className={styles.intro}>
              <h1 id="landing-title">Город по твоему маршруту</h1>
              <p>
                Спроси у ИИ, куда сходить.
                <br />
                Сохрани интересные места в поездку
              </p>
              <Link className={styles.action} href="/map">
                Найти места
              </Link>
            </div>

            <div className={styles.visual}>
              <Image
                className={styles.photo}
                src="/landing/city-embankment.webp"
                alt="Городская набережная на закате"
                fill
                priority
                sizes="(max-width: 760px) 100vw, (max-width: 1720px) 52vw, 880px"
              />
              <figure className={styles.preview}>
                <figcaption>Места на карте</figcaption>
                <Image
                  src="/landing/map-preview.webp"
                  alt=""
                  width={760}
                  height={380}
                  sizes="(max-width: 760px) 45vw, (max-width: 1720px) 20vw, 340px"
                />
              </figure>
            </div>
          </section>

          <section className={styles.route} aria-labelledby="route-title">
            <h2 id="route-title">Твой маршрут на карте</h2>
            <ul className={styles.steps}>
              <li>
                <h3>Спроси в чате</h3>
                <p>Например, «Какие музеи есть в Екатеринбурге?»</p>
              </li>
              <li>
                <h3>Выбери места</h3>
                <p>Открой карточки и отметки на карте.</p>
              </li>
              <li>
                <h3>Собери поездку</h3>
                <p>Войди, сохрани места и назначь время.</p>
              </li>
            </ul>
          </section>
        </main>
      </div>
    </div>
  );
}
