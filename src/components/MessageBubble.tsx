interface Message {
  id: string;
  nickname: string;
  text: string;
  timestamp: number;
}

export default function MessageBubble({
  message,
  isOwn,
}: {
  message: Message;
  isOwn: boolean;
}) {
  const time = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      className={`message-enter flex mb-3 ${isOwn ? 'justify-end' : 'justify-start'}`}
    >
      <div
        className={`max-w-[75%] px-4 py-2.5 rounded-2xl shadow-sm ${
          isOwn
            ? 'bg-blue-600 text-white rounded-br-md'
            : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-bl-md'
        }`}
      >
        {!isOwn && (
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-0.5">
            {message.nickname}
          </p>
        )}
        <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
          {message.text}
        </p>
        <p
          className={`text-[10px] mt-1 text-right ${
            isOwn
              ? 'text-blue-200'
              : 'text-gray-400 dark:text-gray-500'
          }`}
        >
          {time}
        </p>
      </div>
    </div>
  );
}
