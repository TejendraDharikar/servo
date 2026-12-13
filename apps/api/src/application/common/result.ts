export class Result<TValue, TError = Error> {
  private constructor(
    private readonly _isSuccess: boolean,
    private readonly _value?: TValue,
    private readonly _error?: TError,
  ) {}

  get isSuccess(): boolean {
    return this._isSuccess;
  }

  get isFailure(): boolean {
    return !this._isSuccess;
  }

  get value(): TValue {
    if (!this._isSuccess) {
      throw new Error("Cannot get the value of an unsuccessful result.");
    }
    return this._value as TValue;
  }

  get error(): TError {
    if (this._isSuccess) {
      throw new Error("Cannot get the error of a successful result.");
    }
    return this._error as TError;
  }

  static ok<V, E = Error>(value: V): Result<V, E> {
    return new Result<V, E>(true, value, undefined);
  }

  static fail<V, E = Error>(error: E): Result<V, E> {
    return new Result<V, E>(false, undefined, error);
  }
}
