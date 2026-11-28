import { MockMailboxProvider } from "./mock-provider";

export class MockMicrosoftProvider extends MockMailboxProvider {
  readonly name = "MICROSOFT";
  protected readonly idPrefix = "microsoft";
  protected readonly failureMessage =
    "Microsoft 365 is temporarily unavailable.";
}
