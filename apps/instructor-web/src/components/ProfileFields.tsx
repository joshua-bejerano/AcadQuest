import {Select,DateField} from "./Fields";
import {
  genders,
  dateString,
  validPhone,
  type PersonalDetails,
} from "../../../../packages/shared/community";
export function detailIssue(name: string, value: string) {
  if (name === "contactNumber" && value.trim() && !validPhone(value.trim()))
    return "Enter 7 to 15 digits with an optional country code.";
  if (
    name === "birthday" &&
    value &&
    (value < "1900-01-01" || value > dateString(new Date()))
  )
    return "Choose a birthday between 1900 and today.";
  return "";
}
export function ProfileFields({
  values = {},
  errors = {},
}: {
  values?: PersonalDetails;
  errors?: Record<string, string>;
}) {
  return (
    <div className="profileFields">
      <strong>Personal information</strong>
      <small>These fields are optional and private by default.</small>
      <label>
        Birthday
        <DateField
          type="date"
          name="birthday"
          autoComplete="bday"
          min="1900-01-01"
          max={dateString(new Date())}
          defaultValue={values.birthday}
        />
      </label>
      {errors.birthday && <small role="alert">{errors.birthday}</small>}
      <label>
        Gender
        <Select name="gender" defaultValue={values.gender ?? ""}>
          <option value="">Select gender</option>
          {genders.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </Select>
      </label>
      <label>
        Address
        <input
          name="address"
          autoComplete="street-address"
          maxLength={300}
          defaultValue={values.address}
        />
      </label>
      <label>
        Contact number
        <input
          type="tel"
          name="contactNumber"
          autoComplete="tel"
          maxLength={32}
          defaultValue={values.contactNumber}
        />
      </label>
      {errors.contactNumber && (
        <small role="alert">{errors.contactNumber}</small>
      )}
    </div>
  );
}
