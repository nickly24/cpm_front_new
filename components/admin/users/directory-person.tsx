import styles from "./admin-users.module.css";

export function DirectoryPerson({ name, id }: { name: string; id: number }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
  return (
    <div className={styles.person}>
      <span className={styles.initials} data-tone={id % 5} aria-hidden="true">{initials}</span>
      <div>
        <div className={styles.memberName}>{name}</div>
        <div className={styles.memberMeta}>ID {id}</div>
      </div>
    </div>
  );
}
