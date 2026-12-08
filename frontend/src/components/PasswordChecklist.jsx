import { getPasswordChecklist } from '../utils/passwordValidation';

const PasswordChecklist = ({ password }) => {
  const items = getPasswordChecklist(password);

  return (
    <ul className="password-checklist" aria-label="Password requirements">
      {items.map((item) => (
        <li
          key={item.key}
          className={`pw-rule ${item.passed ? 'pass' : ''}`}
        >
          <span>{item.passed ? '✓' : '○'}</span>
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  );
};

export default PasswordChecklist;
