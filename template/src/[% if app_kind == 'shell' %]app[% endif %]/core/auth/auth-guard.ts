import { inject } from '@angular/core';
import type { CanActivateChildFn } from '@angular/router';
import { Auth } from './auth';

/** Protects every shell route (and the remotes mounted below them). */
export const authGuard: CanActivateChildFn = () => inject(Auth).ensureSignedIn();
