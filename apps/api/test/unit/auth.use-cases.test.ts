import { beforeEach, describe, expect, it } from "vitest";
import { LoginUser } from "../../src/application/use-cases/auth/login-user.use-case.js";
import { RegisterUser } from "../../src/application/use-cases/auth/register-user.use-case.js";
import { UserRole } from "../../src/domain/enums/user-role.enum.js";
import { ConflictError } from "../../src/domain/errors/conflict.error.js";
import { UnauthorizedError } from "../../src/domain/errors/unauthorized.error.js";
import { FakeUserRepository, fakeHasher, fakeTokens } from "../support/fakes.js";

describe("auth use cases", () => {
  let users: FakeUserRepository;
  let register: RegisterUser;
  let login: LoginUser;

  beforeEach(() => {
    users = new FakeUserRepository();
    register = new RegisterUser(users, fakeHasher, fakeTokens);
    login = new LoginUser(users, fakeHasher, fakeTokens);
  });

  it("registers a customer by default, normalising the email and hashing the password", async () => {
    const result = await register.execute({ name: " Ada ", email: " Ada@Example.COM ", password: "password123" });
    expect(result.user).toMatchObject({ name: "Ada", email: "ada@example.com", role: UserRole.CUSTOMER });
    expect(result.user).not.toHaveProperty("passwordHash");
    expect([...users.users.values()][0].passwordHash).toBe("hashed:password123");
    expect(result.token).toBe(`token:${result.user.id}:CUSTOMER`);
  });

  it("refuses a second account with the same email, whatever its case", async () => {
    await register.execute({ name: "Ada", email: "ada@example.com", password: "password123" });
    await expect(register.execute({ name: "Ada 2", email: "ADA@example.com", password: "x".repeat(8) })).rejects.toThrow(
      ConflictError,
    );
  });

  it("signs in with the right password, any email case", async () => {
    await register.execute({ name: "Ada", email: "ada@example.com", password: "password123", role: UserRole.PROVIDER });
    const result = await login.execute({ email: "ADA@example.com", password: "password123" });
    expect(result.user.role).toBe(UserRole.PROVIDER);
  });

  it("gives the same error for a wrong password and an unknown email", async () => {
    await register.execute({ name: "Ada", email: "ada@example.com", password: "password123" });
    const wrongPassword = login.execute({ email: "ada@example.com", password: "nope" });
    const unknownEmail = login.execute({ email: "who@example.com", password: "password123" });
    await expect(wrongPassword).rejects.toThrow(UnauthorizedError);
    await expect(unknownEmail).rejects.toThrow("Invalid email or password.");
    await expect(wrongPassword).rejects.toThrow("Invalid email or password.");
  });
});
