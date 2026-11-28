export const USER_ROLES = ["CUSTOMER", "ADMIN"] as const;

export type UserRole = (typeof USER_ROLES)[number];

/** The signed-in user a request is made for. */
export type CurrentUser = {
  readonly id: string;
  readonly role: UserRole;
};
