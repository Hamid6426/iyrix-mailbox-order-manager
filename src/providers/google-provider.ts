import { MockMailboxProvider } from "./mock-provider";

export class MockGoogleProvider extends MockMailboxProvider {
  readonly name = "GOOGLE";
  protected readonly idPrefix = "google";
  protected readonly failureMessage =
    "Google Workspace is temporarily unavailable.";
}
