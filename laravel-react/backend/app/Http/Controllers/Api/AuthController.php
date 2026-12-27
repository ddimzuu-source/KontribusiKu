<?php

namespace App\Http\Controllers\Api;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends ApiController
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'email' => ['required', 'email', 'max:150', 'unique:users,email', function (string $attribute, mixed $value, \Closure $fail) {
                if (!$this->isCampusEmail((string) $value)) {
                    $fail('Pendaftaran hanya untuk email kampus (' . implode(', ', $this->campusDomains()) . ').');
                }
            }],
            'password' => 'required|string|min:8|confirmed',
        ]);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'role' => 'user',
            'is_active' => true,
        ]);

        return response()->json([
            'token' => $user->createToken('api')->plainTextToken,
            'user' => $user->toApi(),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        $user = User::where('email', $data['email'])->first();

        if (!$user || !Hash::check($data['password'], $user->password)) {
            return response()->json(['message' => 'Email atau password salah.'], 401);
        }
        if (!$user->is_active) {
            return response()->json(['message' => 'Akun dinonaktifkan. Hubungi admin.'], 403);
        }
        // Admin boleh masuk dengan email apa pun, supaya selalu ada jalan masuk.
        if (!$user->isAdmin() && !$this->isCampusEmail($user->email)) {
            return response()->json(['message' => 'Login hanya untuk akun email kampus.'], 403);
        }

        return response()->json([
            'token' => $user->createToken('api')->plainTextToken,
            'user' => $user->toApi(),
        ]);
    }

    public function logout(Request $request)
    {
        $token = $request->user()->currentAccessToken();
        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }
        return response()->noContent();
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $request->user()->toApi()]);
    }

    /** Daftar domain kampus dari KK_ALLOWED_EMAIL_DOMAINS (kosong = aturan tidak aktif). */
    private function campusDomains(): array
    {
        return array_map('strtolower', config('kontribusiku.allowed_email_domains', []));
    }

    /** Email lolos jika tidak ada aturan domain, atau domainnya sama dengan / subdomain dari daftar kampus. */
    private function isCampusEmail(string $email): bool
    {
        $domains = $this->campusDomains();
        if (empty($domains)) {
            return true;
        }
        $host = strtolower(substr(strrchr($email, '@') ?: '', 1));
        foreach ($domains as $domain) {
            if ($host === $domain || str_ends_with($host, '.' . $domain)) {
                return true;
            }
        }
        return false;
    }
}
